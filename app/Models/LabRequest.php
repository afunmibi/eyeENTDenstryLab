<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class LabRequest extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id',
        'visit_id',
        'patient_id',
        'doctor_id',
        'lab_technician_id',
        'lab_test_id',
        'status',
        'billing_type',
        'payment_clearance',
        'pa_code',
        'pa_code_verified_at',
        'payment_confirmed_at',
        'payment_confirmed_by',
        'invoice_id',
        'priority',
        'clinical_notes',
        'sample_collected_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'sample_collected_at' => 'datetime',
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

    public function labTechnician(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lab_technician_id');
    }

    public function labTest(): BelongsTo
    {
        return $this->belongsTo(LabTest::class);
    }

    public function labResult(): HasOne
    {
        return $this->hasOne(LabResult::class);
    }
}
