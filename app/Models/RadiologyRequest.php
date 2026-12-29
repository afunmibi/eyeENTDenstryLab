<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RadiologyRequest extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id',
        'visit_id',
        'patient_id',
        'doctor_id',
        'radiologist_id',
        'radiology_test_id',
        'status',
        'billing_type',
        'payment_clearance',
        'pa_code',
        'pa_code_verified_at',
        'payment_confirmed_at',
        'payment_confirmed_by',
        'invoice_id',
        'clinical_notes',
        'scheduled_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function visit(): BelongsTo
    {
        return $this->belongsTo(Visit::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function radiologist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'radiologist_id');
    }

    public function radiologyTest(): BelongsTo
    {
        return $this->belongsTo(RadiologyTest::class);
    }

    public function radiologyResult(): HasOne
    {
        return $this->hasOne(RadiologyResult::class);
    }
}
