<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Tenant extends Model
{
    use HasFactory;

    public const PLAN_LIMITS = [
        'free' => ['max_users' => 5, 'max_patients' => 250],
        'starter' => ['max_users' => 20, 'max_patients' => 2000],
        'pro' => ['max_users' => 100, 'max_patients' => 25000],
        'enterprise' => ['max_users' => 1000, 'max_patients' => 500000],
    ];

    protected $fillable = [
        'name',
        'slug',
        'specialty',
        'specialties',
        'email',
        'phone',
        'address',
        'plan',
        'status',
        'trial_ends_at',
        'subscription_ends_at',
        'billing_cycle',
        'custom_prices',
        'max_users',
        'max_patients',
        'settings',
    ];

    protected function casts(): array
    {
        return [
            'trial_ends_at' => 'datetime',
            'subscription_ends_at' => 'datetime',
            'specialties' => 'array',
            'custom_prices' => 'array',
            'settings' => 'array',
            'max_users' => 'integer',
            'max_patients' => 'integer',
        ];
    }

    public static function normalizeSpecialties(mixed $input, ?string $fallback = null): array
    {
        $allKeys = array_keys((array) config('specialties.items', []));
        $individualKeys = array_values(array_diff($allKeys, ['all']));

        $raw = [];
        if (is_array($input)) {
            $raw = $input;
        } elseif (is_string($input) && trim($input) !== '') {
            $raw = array_map('trim', explode(',', $input));
        }

        $valid = [];
        foreach ($raw as $key) {
            if (is_string($key) && in_array($key, $allKeys, true)) {
                $valid[] = $key;
            }
        }
        $valid = array_values(array_unique($valid));

        if (empty($valid)) {
            $fb = ($fallback && in_array($fallback, $allKeys, true)) ? $fallback : 'all';
            return [$fb];
        }

        if (in_array('all', $valid, true)) {
            return ['all'];
        }

        if (count($individualKeys) > 0 && count(array_diff($individualKeys, $valid)) === 0) {
            return ['all'];
        }

        return $valid;
    }

    public function resolvedSpecialties(): array
    {
        return self::normalizeSpecialties($this->specialties, $this->specialty ?: 'all');
    }

    public function isSuspended(): bool
    {
        return $this->status === 'suspended';
    }

    /** Access end date: paid subscription takes priority over trial. */
    public function accessEndsAt(): ?\Illuminate\Support\Carbon
    {
        return $this->subscription_ends_at ?? $this->trial_ends_at;
    }

    public function hasActiveAccess(): bool
    {
        if ($this->isSuspended()) {
            return false;
        }
        $end = $this->accessEndsAt();
        return $end === null ? $this->status === 'active' : $end->isFuture();
    }

    public function daysRemaining(): int
    {
        $end = $this->accessEndsAt();
        return $end && $end->isFuture() ? (int) ceil(now()->floatDiffInDays($end)) : 0;
    }

    public function subscriptionState(): string
    {
        if ($this->isSuspended()) return 'suspended';
        if (!$this->hasActiveAccess()) return 'expired';
        return $this->subscription_ends_at ? 'active' : 'trial';
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class)->withoutGlobalScope('tenant');
    }

    public function patients(): HasMany
    {
        return $this->hasMany(Patient::class)->withoutGlobalScope('tenant');
    }

    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class)->withoutGlobalScope('tenant');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class)->withoutGlobalScope('tenant');
    }

    public function departments(): HasMany
    {
        return $this->hasMany(Department::class)->withoutGlobalScope('tenant');
    }

    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class)->withoutGlobalScope('tenant');
    }
}
