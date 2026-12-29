<?php

namespace App\Http\Controllers\Api;

use App\Models\BankAccount;
use App\Models\SubscriptionPayment;
use App\Models\Tenant;
use App\Support\SubscriptionConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SubscriptionController extends BaseController
{
    public static function plans(string|array|null $specialty = null, ?Tenant $tenant = null): array
    {
        return SubscriptionConfig::plans($specialty, $tenant);
    }

    public function show(Request $request)
    {
        $tenant = Tenant::find($request->user()->tenant_id);
        if (!$tenant) {
            return $this->sendError('No clinic associated with this account', 404);
        }

        $currentSpecs = $tenant->resolvedSpecialties();
        $previewSpecs = $request->filled('specialties')
            ? Tenant::normalizeSpecialties($request->query('specialties'))
            : $currentSpecs;

        return $this->sendResponse([
            'state' => $tenant->subscriptionState(),
            'billing_cycle' => $tenant->billing_cycle,
            'ends_at' => $tenant->accessEndsAt(),
            'days_remaining' => $tenant->daysRemaining(),
            'current_specialties' => $currentSpecs,
            'selected_specialties' => $previewSpecs,
            'bundle_discount_percent' => SubscriptionConfig::bundleDiscountPercent(),
            'plans' => self::plans($previewSpecs, $tenant),
            'bank' => SubscriptionConfig::bank(),
            'banks' => SubscriptionConfig::platformBanks(),
            'currency' => SubscriptionConfig::currency(),
            'payments' => SubscriptionPayment::with('bankAccount:id,bank_name,account_name,account_number')
                ->where('tenant_id', $tenant->id)
                ->latest()
                ->take(20)
                ->get(),
        ], 'Subscription retrieved successfully');
    }

    public function submitPayment(Request $request)
    {
        $tenant = Tenant::findOrFail($request->user()->tenant_id);
        $validSpecKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'plan_key' => 'required|in:monthly,quarterly,biannual,annual',
            'specialties' => 'nullable|array|min:1',
            'specialties.*' => 'string|in:' . $validSpecKeys,
            'bank_account_id' => 'nullable|integer',
            'payer_name' => 'required|string|max:255',
            'payer_bank' => 'nullable|string|max:255',
            'paid_on' => 'required|date|before_or_equal:today',
            'note' => 'nullable|string|max:1000',
        ]);

        $chosenSpecs = $request->filled('specialties')
            ? Tenant::normalizeSpecialties($request->input('specialties'))
            : $tenant->resolvedSpecialties();

        $plansByKey = collect(self::plans($chosenSpecs, $tenant))->keyBy('key');

        $bankAccountId = null;
        if ($request->filled('bank_account_id')) {
            $bankExists = BankAccount::platform()->where('id', $request->bank_account_id)->exists();
            if (!$bankExists) {
                return $this->sendError('Selected platform bank account is invalid.', 422);
            }
            $bankAccountId = (int) $request->bank_account_id;
        }

        $plan = $plansByKey[$request->plan_key];

        $payment = SubscriptionPayment::create([
            'tenant_id' => $tenant->id,
            'bank_account_id' => $bankAccountId,
            'reference' => 'SUB-' . strtoupper(Str::random(8)),
            'plan_key' => $request->plan_key,
            'selected_specialties' => $chosenSpecs,
            'months' => $plan['months'],
            'amount' => $plan['price'],
            'currency' => SubscriptionConfig::currency(),
            'payer_name' => $request->payer_name,
            'payer_bank' => $request->payer_bank,
            'paid_on' => $request->paid_on,
            'note' => $request->note,
            'status' => 'pending',
        ]);

        return $this->sendResponse($payment->load('bankAccount:id,bank_name,account_name,account_number'), 'Payment submitted. Access is extended once we confirm the transfer.', 201);
    }
}
