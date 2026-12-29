<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id',
        'department_id',
        'role_id',
        'name',
        'username',
        'email',
        'password',
        'phone',
        'address',
        'date_of_birth',
        'gender',
        'employee_id',
        'specialization',
        'specialty',
        'license_number',
        'is_active',
        'is_super_admin',
        'avatar',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_active' => 'boolean',
            'is_super_admin' => 'boolean',
            'password' => 'hashed',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function patients(): HasMany
    {
        return $this->hasMany(Patient::class, 'doctor_id');
    }

    public function consultations(): HasMany
    {
        return $this->hasMany(Consultation::class, 'doctor_id');
    }

    public function labRequests(): HasMany
    {
        return $this->hasMany(LabRequest::class, 'doctor_id');
    }

    public function radiologyRequests(): HasMany
    {
        return $this->hasMany(RadiologyRequest::class, 'doctor_id');
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class, 'doctor_id');
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class, 'doctor_id');
    }

    public function triageRecords(): HasMany
    {
        return $this->hasMany(TriageRecord::class, 'nurse_id');
    }

    public function queueAssignments(): HasMany
    {
        return $this->hasMany(Queue::class, 'assigned_to');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'user_id');
    }

    public function sentMessages(): HasMany
    {
        return $this->hasMany(Notification::class, 'sender_id');
    }

    public function effectiveSpecialties(): array
    {
        if ($this->is_super_admin) {
            return ['super_admin'];
        }

        $tenantSpecs = $this->tenant ? $this->tenant->resolvedSpecialties() : ['all'];

        if ($tenantSpecs !== ['all']) {
            $roleSlug = $this->role?->slug;
            $roleSpec = $roleSlug ? config("specialties.role_map.{$roleSlug}") : null;
            if ($roleSpec && $roleSpec !== 'all' && in_array($roleSpec, $tenantSpecs, true)) {
                return [$roleSpec];
            }
            if (!empty($this->specialty) && $this->specialty !== 'all' && in_array($this->specialty, $tenantSpecs, true) && $roleSlug !== 'admin') {
                return [$this->specialty];
            }
            return $tenantSpecs;
        }

        if (!empty($this->specialty) && $this->specialty !== 'all') {
            return [$this->specialty];
        }

        $roleSlug = $this->role?->slug;
        return [config("specialties.role_map.{$roleSlug}", 'all')];
    }

    public function effectiveSpecialty(): string
    {
        return $this->effectiveSpecialties()[0] ?? 'all';
    }

    public function homePath(): string
    {
        if ($this->is_super_admin) {
            return '/super-admin';
        }

        $roleSlug = $this->role?->slug;
        if ($roleSlug && $roleSlug !== 'admin') {
            $staffRule = config("specialties.staff_roles.{$roleSlug}");
            if (is_array($staffRule) && !empty($staffRule['home_path'])) {
                // For nurse in a Pharmacy-only or Lab-only clinic without clinical_core, fall back to /patients
                if ($staffRule['home_path'] === '/queues' && !$this->tenantHasModule('clinical_core')) {
                    return '/patients';
                }
                if ($roleSlug === 'cashier' && $this->effectiveSpecialties() === ['pharmacy']) {
                    return '/pharmacy/pos';
                }
                return $staffRule['home_path'];
            }
        }

        $spec = $this->effectiveSpecialty();
        return config("specialties.items.{$spec}.home_path", '/dashboard');
    }

    public function tenantHasModule(string $module): bool
    {
        foreach ($this->effectiveSpecialties() as $spec) {
            if ($spec === 'all') {
                return true;
            }
            $modules = config("specialties.items.{$spec}.modules", []);
            if (in_array('*', $modules, true) || in_array($module, $modules, true)) {
                return true;
            }
        }

        return false;
    }

    public function canAccessModule(string $module): bool
    {
        if ($this->is_super_admin) {
            return true;
        }

        $roleSlug = $this->role?->slug;

        // Staff role restrictions (Admin has full access to clinic's subscribed modules)
        if ($roleSlug && $roleSlug !== 'admin') {
            $staffRule = config("specialties.staff_roles.{$roleSlug}");
            if (is_array($staffRule)) {
                if (in_array($module, $staffRule['denied_modules'] ?? [], true)) {
                    return false;
                }
                if (!empty($staffRule['allowed_modules']) && !in_array($module, $staffRule['allowed_modules'], true)) {
                    return false;
                }
            } else {
                // Specialty staff (pharmacist, dentist, etc.) cannot access clinic admin-only modules
                if (in_array($module, ['users', 'settings', 'subscription'], true)) {
                    return false;
                }
            }
        }

        // Non-specialty operational modules (billing, users, settings, reports, audit, service_prices)
        if (in_array($module, ['users', 'settings', 'subscription', 'billing', 'service_prices', 'reports', 'audit'], true)) {
            return true;
        }

        return $this->tenantHasModule($module);
    }

    public function appendSpecialtyMeta(): self
    {
        $specs = $this->effectiveSpecialties();
        $this->setAttribute('effective_specialty', $specs[0] ?? 'all');
        $this->setAttribute('effective_specialties', $specs);
        $this->setAttribute('home_path', $this->homePath());
        return $this;
    }
}
