<?php

namespace App\Support;

use App\Models\BankAccount;
use App\Models\Setting;
use App\Models\Tenant;
use Illuminate\Database\QueryException;

class SubscriptionConfig
{
    public const GROUP = 'platform_subscription';
    public const GLOBAL_GROUP = 'global';

    private static function getSetting(string $key, mixed $default = null): mixed
    {
        try {
            $row = Setting::withoutGlobalScope('tenant')
                ->whereNull('tenant_id')
                ->where('key', $key)
                ->first();
        } catch (QueryException) {
            return $default;
        }

        if (!$row || $row->value === null || $row->value === '') {
            return $default;
        }

        if ($row->type === 'json') {
            $decoded = json_decode($row->value, true);
            return json_last_error() === JSON_ERROR_NONE ? $decoded : $default;
        }

        if ($row->type === 'integer') {
            return (int) $row->value;
        }

        if ($row->type === 'boolean') {
            return $row->value === '1' || $row->value === 'true';
        }

        return $row->value;
    }

    private static function upsertPlatformSetting(
        string $key,
        mixed $value,
        string $type = 'json',
        string $group = self::GROUP
    ): void {
        $encoded = match ($type) {
            'json' => json_encode($value),
            'boolean' => $value ? '1' : '0',
            default => (string) $value,
        };

        $row = Setting::withoutGlobalScope('tenant')
            ->whereNull('tenant_id')
            ->where('key', $key)
            ->first();

        if ($row) {
            $row->update([
                'value' => $encoded,
                'group' => $group,
                'type' => $type,
            ]);
        } else {
            Setting::withoutGlobalScope('tenant')->create([
                'tenant_id' => null,
                'key' => $key,
                'value' => $encoded,
                'group' => $group,
                'type' => $type,
            ]);
        }
    }

    public static function currency(): string
    {
        return (string) config('subscription.currency', 'NGN');
    }

    public static function trialDays(): int
    {
        $stored = self::getSetting('sub_trial_days');
        return $stored !== null ? max(0, (int) $stored) : (int) config('subscription.trial_days', 14);
    }

    public static function platformBanks(): array
    {
        try {
            $rows = BankAccount::platform()
                ->where('is_active', true)
                ->orderByDesc('is_default')
                ->orderBy('id')
                ->get()
                ->toArray();

            if (!empty($rows)) {
                return $rows;
            }
        } catch (QueryException) {
            // Fall back to config/settings bank if table not migrated yet
        }

        $fallback = self::fallbackBank();
        return [array_merge(['id' => null, 'is_default' => true, 'is_active' => true], $fallback)];
    }

    private static function fallbackBank(): array
    {
        $defaults = (array) config('subscription.bank', []);
        $stored = self::getSetting('sub_bank');

        if (is_array($stored)) {
            return array_merge($defaults, $stored);
        }

        return $defaults;
    }

    public static function bank(): array
    {
        $banks = self::platformBanks();
        return $banks[0] ?? self::fallbackBank();
    }

    public static function rawPlanPrices(): array
    {
        $cfgPlans = (array) config('subscription.plans', []);
        $defaults = [];
        foreach ($cfgPlans as $key => $plan) {
            $defaults[$key] = (float) ($plan['price'] ?? 0);
        }

        $stored = self::getSetting('sub_plans');
        if (is_array($stored)) {
            foreach ($defaults as $key => $defaultPrice) {
                if (isset($stored[$key]) && is_numeric($stored[$key])) {
                    $defaults[$key] = (float) $stored[$key];
                }
            }
        }

        return $defaults;
    }

    public static function rawSpecialtyPrices(): array
    {
        $stored = self::getSetting('sub_specialty_prices');
        return is_array($stored) ? $stored : [];
    }

    public static function bundleDiscountPercent(): float
    {
        $stored = self::getSetting('sub_bundle_discount_percent');
        if ($stored === null || !is_numeric($stored)) {
            return 0.0;
        }
        return max(0.0, min(90.0, (float) $stored));
    }

    /**
     * Price precedence:
     * 1. Client custom price (tenants.custom_prices) when matching current tenant specialties
     * 2. Empty selection (public landing default): base global price
     * 3. Single specialty or 'all': specialty override or global base price
     * 4. Combined multi-specialty package (2+): sum of each specialty's price minus bundle discount %
     */
    public static function plans(string|array|null $specialty = null, ?Tenant $tenant = null): array
    {
        if ($specialty === null || $specialty === '' || (is_array($specialty) && empty($specialty))) {
            $specs = $tenant ? $tenant->resolvedSpecialties() : [];
        } else {
            $specs = Tenant::normalizeSpecialties($specialty);
        }

        $tenantSpecs = $tenant ? $tenant->resolvedSpecialties() : null;
        $matchesTenantPackage = $tenantSpecs !== null && $specs === $tenantSpecs;

        $cfgPlans = (array) config('subscription.plans', []);
        $basePrices = self::rawPlanPrices();
        $specOverrides = self::rawSpecialtyPrices();
        $clientCustom = ($tenant && is_array($tenant->custom_prices)) ? $tenant->custom_prices : [];
        $discountPct = self::bundleDiscountPercent();

        $resolvedPrices = [];
        $sources = [];

        foreach ($cfgPlans as $key => $plan) {
            $base = (float) ($basePrices[$key] ?? $plan['price'] ?? 0);

            if ($matchesTenantPackage && isset($clientCustom[$key]) && $clientCustom[$key] !== '' && $clientCustom[$key] !== null && is_numeric($clientCustom[$key])) {
                $resolvedPrices[$key] = (float) $clientCustom[$key];
                $sources[$key] = 'client_custom';
            } elseif (empty($specs)) {
                $resolvedPrices[$key] = $base;
                $sources[$key] = 'global';
            } elseif ($specs === ['all']) {
                if (isset($specOverrides['all'][$key]) && $specOverrides['all'][$key] !== '' && $specOverrides['all'][$key] !== null && is_numeric($specOverrides['all'][$key])) {
                    $resolvedPrices[$key] = (float) $specOverrides['all'][$key];
                    $sources[$key] = 'specialty';
                } else {
                    $resolvedPrices[$key] = $base;
                    $sources[$key] = 'global';
                }
            } elseif (count($specs) === 1) {
                $s = $specs[0];
                if (isset($specOverrides[$s][$key]) && $specOverrides[$s][$key] !== '' && $specOverrides[$s][$key] !== null && is_numeric($specOverrides[$s][$key])) {
                    $resolvedPrices[$key] = (float) $specOverrides[$s][$key];
                    $sources[$key] = 'specialty';
                } else {
                    $resolvedPrices[$key] = $base;
                    $sources[$key] = 'global';
                }
            } else {
                // Combined package (e.g. Pharmacy + Dental): sum each specialty's price, then apply bundle discount %
                $sum = 0.0;
                foreach ($specs as $s) {
                    $sum += (isset($specOverrides[$s][$key]) && $specOverrides[$s][$key] !== '' && $specOverrides[$s][$key] !== null && is_numeric($specOverrides[$s][$key]))
                        ? (float) $specOverrides[$s][$key]
                        : $base;
                }
                $resolvedPrices[$key] = round($sum * (1 - ($discountPct / 100)), 2);
                $sources[$key] = 'bundle';
            }
        }

        $monthlyPrice = $resolvedPrices['monthly'] ?? 0;
        $currency = self::currency();
        $out = [];

        foreach ($cfgPlans as $key => $plan) {
            $price = $resolvedPrices[$key];
            $months = max(1, (int) ($plan['months'] ?? 1));
            $full = $monthlyPrice * $months;
            $source = $sources[$key];

            $out[] = [
                'key' => $key,
                'label' => $plan['label'] ?? "{$months} Month(s)",
                'months' => $months,
                'price' => $price,
                'currency' => $currency,
                'per_month' => round($price / $months, 2),
                'savings' => max(0, $full - $price),
                'is_custom_price' => $source !== 'global',
                'price_source' => $source,
                'selected_specialties' => $specs,
                'bundle_discount_percent' => $discountPct,
            ];
        }

        return $out;
    }

    public static function save(array $data): void
    {
        if (isset($data['plans']) && is_array($data['plans'])) {
            $cleanPlans = [];
            foreach (['monthly', 'quarterly', 'biannual', 'annual'] as $key) {
                if (isset($data['plans'][$key]) && is_numeric($data['plans'][$key])) {
                    $cleanPlans[$key] = (float) $data['plans'][$key];
                }
            }
            self::upsertPlatformSetting('sub_plans', $cleanPlans, 'json', self::GROUP);
        }

        if (array_key_exists('specialty_prices', $data) && is_array($data['specialty_prices'])) {
            $cleanOverrides = [];
            foreach ($data['specialty_prices'] as $specKey => $planMap) {
                if (!is_array($planMap)) {
                    continue;
                }
                $row = [];
                foreach (['monthly', 'quarterly', 'biannual', 'annual'] as $pKey) {
                    if (isset($planMap[$pKey]) && $planMap[$pKey] !== '' && $planMap[$pKey] !== null && is_numeric($planMap[$pKey])) {
                        $row[$pKey] = (float) $planMap[$pKey];
                    }
                }
                if (!empty($row)) {
                    $cleanOverrides[$specKey] = $row;
                }
            }
            self::upsertPlatformSetting('sub_specialty_prices', $cleanOverrides, 'json', self::GROUP);
        }

        if (isset($data['trial_days']) && is_numeric($data['trial_days'])) {
            self::upsertPlatformSetting('sub_trial_days', max(0, (int) $data['trial_days']), 'integer', self::GROUP);
        }

        if (array_key_exists('bundle_discount_percent', $data) && $data['bundle_discount_percent'] !== '' && $data['bundle_discount_percent'] !== null && is_numeric($data['bundle_discount_percent'])) {
            $pct = max(0.0, min(90.0, (float) $data['bundle_discount_percent']));
            self::upsertPlatformSetting('sub_bundle_discount_percent', $pct, 'string', self::GROUP);
        }

        if (isset($data['bank']) && is_array($data['bank'])) {
            $cleanBank = [
                'bank_name' => (string) ($data['bank']['bank_name'] ?? ''),
                'account_name' => (string) ($data['bank']['account_name'] ?? ''),
                'account_number' => (string) ($data['bank']['account_number'] ?? ''),
                'instructions' => (string) ($data['bank']['instructions'] ?? ''),
            ];
            self::upsertPlatformSetting('sub_bank', $cleanBank, 'json', self::GROUP);
        }
    }

    public static function globalSettings(): array
    {
        $defaults = [
            'platform_name' => (string) config('subscription.brand', 'HMS'),
            'platform_tagline' => 'Hospital management software built for eye, ENT & dental clinics',
            'support_email' => 'support@hms.local',
            'support_phone' => '+234 800 000 0000',
            'company_address' => 'Lagos, Nigeria',
            'allow_self_registration' => true,
            'maintenance_notice' => '',
        ];

        $allow = self::getSetting('global_allow_self_registration');

        return [
            'platform_name' => (string) (self::getSetting('global_platform_name') ?? $defaults['platform_name']),
            'platform_tagline' => (string) (self::getSetting('global_platform_tagline') ?? $defaults['platform_tagline']),
            'support_email' => (string) (self::getSetting('global_support_email') ?? $defaults['support_email']),
            'support_phone' => (string) (self::getSetting('global_support_phone') ?? $defaults['support_phone']),
            'company_address' => (string) (self::getSetting('global_company_address') ?? $defaults['company_address']),
            'allow_self_registration' => $allow === null ? $defaults['allow_self_registration'] : (bool) $allow,
            'maintenance_notice' => (string) (self::getSetting('global_maintenance_notice') ?? $defaults['maintenance_notice']),
        ];
    }

    public static function saveGlobalSettings(array $data): array
    {
        $stringKeys = [
            'platform_name',
            'platform_tagline',
            'support_email',
            'support_phone',
            'company_address',
            'maintenance_notice',
        ];

        foreach ($stringKeys as $key) {
            if (array_key_exists($key, $data)) {
                self::upsertPlatformSetting("global_{$key}", (string) ($data[$key] ?? ''), 'string', self::GLOBAL_GROUP);
            }
        }

        if (array_key_exists('allow_self_registration', $data)) {
            self::upsertPlatformSetting(
                'global_allow_self_registration',
                (bool) $data['allow_self_registration'],
                'boolean',
                self::GLOBAL_GROUP
            );
        }

        return self::globalSettings();
    }
}
