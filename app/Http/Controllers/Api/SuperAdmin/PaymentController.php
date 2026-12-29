<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Api\BaseController;
use App\Models\BankAccount;
use App\Models\Department;
use App\Models\SubscriptionPayment;
use App\Models\Tenant;
use App\Support\SubscriptionConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PaymentController extends BaseController
{
    public function index(Request $request)
    {
        $query = SubscriptionPayment::with([
            'tenant:id,name,slug,email',
            'bankAccount:id,bank_name,account_name,account_number',
        ]);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('reference', 'like', "%{$s}%")
                  ->orWhere('payer_name', 'like', "%{$s}%")
                  ->orWhere('payer_bank', 'like', "%{$s}%")
                  ->orWhereHas('tenant', function ($tq) use ($s) {
                      $tq->where('name', 'like', "%{$s}%")
                         ->orWhere('email', 'like', "%{$s}%");
                  });
            });
        }

        return $this->sendResponse($query->latest()->paginate(30), 'Payments retrieved successfully');
    }

    public function summary()
    {
        return $this->sendResponse([
            'confirmed_revenue' => (float) SubscriptionPayment::where('status', 'approved')->sum('amount'),
            'pending_count' => SubscriptionPayment::where('status', 'pending')->count(),
            'approved_count' => SubscriptionPayment::where('status', 'approved')->count(),
            'rejected_count' => SubscriptionPayment::where('status', 'rejected')->count(),
        ], 'Payment summary retrieved successfully');
    }

    public function store(Request $request)
    {
        $validSpecialties = array_keys(config('specialties.items', []));

        $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'plan_key' => 'required|in:monthly,quarterly,biannual,annual',
            'specialties' => 'nullable|array|min:1',
            'specialties.*' => ['string', Rule::in($validSpecialties)],
            'amount' => 'nullable|numeric|min:0',
            'bank_account_id' => 'nullable|integer',
            'payer_name' => 'required|string|max:255',
            'payer_bank' => 'nullable|string|max:255',
            'paid_on' => 'required|date|before_or_equal:today',
            'note' => 'nullable|string|max:1000',
            'auto_approve' => 'boolean',
        ]);

        $bankAccountId = null;
        if ($request->filled('bank_account_id')) {
            $bank = BankAccount::platform()->find($request->bank_account_id);
            if (!$bank) {
                return $this->sendError('Selected platform bank account is invalid', 422);
            }
            $bankAccountId = $bank->id;
        }

        $tenant = Tenant::findOrFail($request->tenant_id);
        $chosenSpecs = $request->filled('specialties')
            ? Tenant::normalizeSpecialties($request->input('specialties'))
            : $tenant->resolvedSpecialties();

        $plan = collect(SubscriptionConfig::plans($chosenSpecs, $tenant))->firstWhere('key', $request->plan_key);
        if (!$plan) {
            return $this->sendError('Unknown subscription plan', 422);
        }

        $amount = ($request->filled('amount') && is_numeric($request->amount))
            ? (float) $request->amount
            : (float) $plan['price'];

        $autoApprove = $request->boolean('auto_approve', true);

        $payment = DB::transaction(function () use ($request, $tenant, $chosenSpecs, $plan, $amount, $bankAccountId, $autoApprove) {
            $payment = SubscriptionPayment::create([
                'tenant_id' => $tenant->id,
                'bank_account_id' => $bankAccountId,
                'reference' => 'SUB-' . strtoupper(Str::random(8)),
                'plan_key' => $plan['key'],
                'selected_specialties' => $chosenSpecs,
                'months' => $plan['months'],
                'amount' => $amount,
                'currency' => SubscriptionConfig::currency(),
                'payer_name' => $request->payer_name,
                'payer_bank' => $request->payer_bank,
                'paid_on' => $request->paid_on,
                'note' => $request->note,
                'status' => 'pending',
            ]);

            if ($autoApprove) {
                $this->applyApproval($payment, $request->user()->id, $request->input('review_note') ?: 'Recorded and approved by Super Admin');
            }

            return $payment;
        });

        $message = $autoApprove
            ? 'Payment recorded, approved, and clinic access extended'
            : 'Payment recorded as pending review';

        return $this->sendResponse($payment->fresh(['tenant', 'bankAccount']), $message, 201);
    }

    public function approve(Request $request, $id)
    {
        $payment = SubscriptionPayment::find($id);
        if (!$payment) return $this->sendError('Payment not found', 404);
        if ($payment->status !== 'pending') return $this->sendError('Payment already reviewed', 409);

        DB::transaction(function () use ($payment, $request) {
            $this->applyApproval($payment, $request->user()->id, $request->input('review_note'));
        });

        return $this->sendResponse($payment->fresh(['tenant', 'bankAccount']), 'Payment approved and access extended');
    }

    private function applyApproval(SubscriptionPayment $payment, int $reviewerId, ?string $reviewNote = null): void
    {
        $tenant = Tenant::lockForUpdate()->find($payment->tenant_id);
        $base = $tenant->subscription_ends_at && $tenant->subscription_ends_at->isFuture()
            ? $tenant->subscription_ends_at
            : now();

        $updates = [
            'subscription_ends_at' => $base->copy()->addMonths($payment->months),
            'billing_cycle' => $payment->plan_key,
            'status' => 'active',
        ];

        if (!empty($payment->selected_specialties) && is_array($payment->selected_specialties)) {
            $newSpecs = Tenant::normalizeSpecialties($payment->selected_specialties);
            $updates['specialties'] = $newSpecs;
            $updates['specialty'] = $newSpecs[0];

            $deptsToEnsure = $newSpecs === ['all']
                ? array_values(array_filter(array_column(config('specialties.items'), 'department')))
                : array_values(array_filter(array_map(fn ($k) => config("specialties.items.{$k}.department"), $newSpecs)));

            foreach ($deptsToEnsure as $dept) {
                Department::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'slug' => $dept['slug']],
                    ['name' => $dept['name'], 'is_active' => true]
                );
            }
        }

        $tenant->update($updates);

        $payment->update([
            'status' => 'approved',
            'reviewed_by' => $reviewerId,
            'reviewed_at' => now(),
            'review_note' => $reviewNote,
        ]);
    }

    public function reject(Request $request, $id)
    {
        $payment = SubscriptionPayment::find($id);
        if (!$payment) return $this->sendError('Payment not found', 404);
        if ($payment->status !== 'pending') return $this->sendError('Payment already reviewed', 409);

        $payment->update([
            'status' => 'rejected',
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'review_note' => $request->input('review_note'),
        ]);

        return $this->sendResponse($payment->fresh('tenant'), 'Payment rejected');
    }
}
