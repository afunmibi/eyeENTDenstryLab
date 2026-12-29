<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HmoClaim extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'claim_number', 'hmo_provider_id', 'patient_id', 'enrollment_id',
        'invoice_id', 'created_by', 'pa_code', 'diagnosis', 'service_description',
        'service_date', 'total_amount', 'coverage_percent', 'hmo_amount', 'copay_amount',
        'approved_amount', 'status', 'submitted_at', 'paid_at', 'rejection_reason', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'service_date' => 'date',
            'total_amount' => 'decimal:2',
            'coverage_percent' => 'decimal:2',
            'hmo_amount' => 'decimal:2',
            'copay_amount' => 'decimal:2',
            'approved_amount' => 'decimal:2',
            'submitted_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function provider(): BelongsTo
    {
        return $this->belongsTo(HmoProvider::class, 'hmo_provider_id');
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(PatientHmoEnrollment::class, 'enrollment_id');
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
