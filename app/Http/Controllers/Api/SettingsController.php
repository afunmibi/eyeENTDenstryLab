<?php

namespace App\Http\Controllers\Api;

use App\Models\Setting;
use App\Models\Tenant;
use Illuminate\Http\Request;

class SettingsController extends BaseController
{
    private function clientSettings(Tenant $tenant): array
    {
        $defaults = [
            'clinic_name' => $tenant->name,
            'clinic_email' => $tenant->email ?? '',
            'clinic_phone' => $tenant->phone ?? '',
            'clinic_address' => $tenant->address ?? '',
            'working_hours' => 'Mon - Sat: 8:00 AM - 6:00 PM',
            'appointment_slot_minutes' => '30',
            'invoice_prefix' => 'INV',
            'tax_rate' => '0',
            'receipt_footer' => 'Thank you for choosing our clinic.',
            'show_bank_on_invoice' => '1',
        ];

        $stored = Setting::withoutGlobalScope('tenant')
            ->where('tenant_id', $tenant->id)
            ->pluck('value', 'key')
            ->toArray();

        $merged = array_merge($defaults, $stored);
        if (!isset($stored['clinic_name']) || $stored['clinic_name'] === '') {
            $merged['clinic_name'] = $tenant->name;
        }

        return $merged;
    }

    public function index(Request $request)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required. Use global admin settings instead.', 403);
        }

        $tenant = Tenant::findOrFail($tenantId);

        return $this->sendResponse($this->clientSettings($tenant), 'Client settings retrieved successfully');
    }

    public function update(Request $request)
    {
        $tenantId = $request->user()?->tenant_id;
        if (!$tenantId) {
            return $this->sendError('Client workspace required. Use global admin settings instead.', 403);
        }

        $tenant = Tenant::findOrFail($tenantId);

        $pairs = [];
        if ($request->has('settings') && is_array($request->settings)) {
            $request->validate([
                'settings' => 'required|array',
                'settings.*.key' => 'required|string|max:255',
                'settings.*.value' => 'nullable',
            ]);
            foreach ($request->settings as $setting) {
                $pairs[$setting['key']] = $setting['value'] ?? '';
            }
        } else {
            $allowed = $request->except(['_token', '_method']);
            foreach ($allowed as $key => $value) {
                if (is_string($key) && strlen($key) <= 255 && !is_array($value)) {
                    $pairs[$key] = $value === null ? '' : (string) $value;
                }
            }
        }

        foreach ($pairs as $key => $value) {
            $row = Setting::withoutGlobalScope('tenant')
                ->where('tenant_id', $tenant->id)
                ->where('key', $key)
                ->first();

            if ($row) {
                $row->update([
                    'value' => is_bool($value) ? ($value ? '1' : '0') : (string) $value,
                    'group' => 'client',
                ]);
            } else {
                Setting::withoutGlobalScope('tenant')->create([
                    'tenant_id' => $tenant->id,
                    'key' => $key,
                    'value' => is_bool($value) ? ($value ? '1' : '0') : (string) $value,
                    'group' => 'client',
                    'type' => 'string',
                ]);
            }
        }

        // Keep the Tenant record in sync with clinic profile fields
        $tenantUpdates = [];
        if (array_key_exists('clinic_name', $pairs) && trim((string) $pairs['clinic_name']) !== '') {
            $tenantUpdates['name'] = trim((string) $pairs['clinic_name']);
        }
        if (array_key_exists('clinic_email', $pairs)) {
            $tenantUpdates['email'] = (string) $pairs['clinic_email'];
        }
        if (array_key_exists('clinic_phone', $pairs)) {
            $tenantUpdates['phone'] = (string) $pairs['clinic_phone'];
        }
        if (array_key_exists('clinic_address', $pairs)) {
            $tenantUpdates['address'] = (string) $pairs['clinic_address'];
        }
        if (!empty($tenantUpdates)) {
            $tenant->update($tenantUpdates);
        }

        return $this->sendResponse($this->clientSettings($tenant->fresh()), 'Client settings updated successfully');
    }
}
