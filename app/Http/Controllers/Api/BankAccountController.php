<?php

namespace App\Http\Controllers\Api;

use App\Models\BankAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BankAccountController extends BaseController
{
    public function index(Request $request)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required.', 403);
        }

        $query = BankAccount::forTenant($tenantId);
        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        $banks = $query->orderByDesc('is_default')->orderBy('id')->get();

        return $this->sendResponse($banks, 'Clinic bank accounts retrieved successfully');
    }

    public function store(Request $request)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required.', 403);
        }

        $request->validate([
            'bank_name' => 'required|string|max:255',
            'account_name' => 'required|string|max:255',
            'account_number' => 'required|string|max:50',
            'account_type' => 'nullable|string|max:50',
            'sort_code' => 'nullable|string|max:50',
            'instructions' => 'nullable|string|max:1000',
            'is_default' => 'boolean',
            'is_active' => 'boolean',
        ]);

        $bank = DB::transaction(function () use ($request, $tenantId) {
            $hasAny = BankAccount::forTenant($tenantId)->exists();
            $isDefault = !$hasAny || $request->boolean('is_default');

            if ($isDefault) {
                BankAccount::forTenant($tenantId)->update(['is_default' => false]);
            }

            return BankAccount::create([
                'tenant_id' => $tenantId,
                'bank_name' => $request->bank_name,
                'account_name' => $request->account_name,
                'account_number' => $request->account_number,
                'account_type' => $request->account_type,
                'sort_code' => $request->sort_code,
                'instructions' => $request->instructions,
                'is_default' => $isDefault,
                'is_active' => $request->has('is_active') ? $request->boolean('is_active') : true,
            ]);
        });

        return $this->sendResponse($bank, 'Clinic bank account created successfully', 201);
    }

    public function update(Request $request, $id)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required.', 403);
        }

        $bank = BankAccount::forTenant($tenantId)->find($id);
        if (!$bank) {
            return $this->sendError('Bank account not found', 404);
        }

        $request->validate([
            'bank_name' => 'sometimes|string|max:255',
            'account_name' => 'sometimes|string|max:255',
            'account_number' => 'sometimes|string|max:50',
            'account_type' => 'sometimes|nullable|string|max:50',
            'sort_code' => 'sometimes|nullable|string|max:50',
            'instructions' => 'sometimes|nullable|string|max:1000',
            'is_default' => 'sometimes|boolean',
            'is_active' => 'sometimes|boolean',
        ]);

        DB::transaction(function () use ($request, $bank, $tenantId) {
            if ($request->boolean('is_default')) {
                BankAccount::forTenant($tenantId)->where('id', '!=', $bank->id)->update(['is_default' => false]);
            }

            $bank->update($request->only([
                'bank_name',
                'account_name',
                'account_number',
                'account_type',
                'sort_code',
                'instructions',
                'is_default',
                'is_active',
            ]));
        });

        return $this->sendResponse($bank->fresh(), 'Clinic bank account updated successfully');
    }

    public function destroy(Request $request, $id)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required.', 403);
        }

        $bank = BankAccount::forTenant($tenantId)->find($id);
        if (!$bank) {
            return $this->sendError('Bank account not found', 404);
        }

        DB::transaction(function () use ($bank, $tenantId) {
            $wasDefault = $bank->is_default;
            $bank->delete();

            if ($wasDefault) {
                $next = BankAccount::forTenant($tenantId)
                    ->where('is_active', true)
                    ->orderBy('id')
                    ->first();
                if ($next) {
                    $next->update(['is_default' => true]);
                }
            }
        });

        return $this->sendResponse(null, 'Clinic bank account deleted successfully');
    }
}
