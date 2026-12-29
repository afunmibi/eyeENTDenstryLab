<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class HmoProvider extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'name', 'code', 'scheme_type', 'coverage_percent',
        'contact_person', 'phone', 'email', 'address', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'coverage_percent' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(PatientHmoEnrollment::class, 'hmo_provider_id');
    }

    public function claims(): HasMany
    {
        return $this->hasMany(HmoClaim::class, 'hmo_provider_id');
    }
}
