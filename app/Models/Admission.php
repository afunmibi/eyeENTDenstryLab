<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Admission extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'visit_id',
        'patient_id',
        'bed_id',
        'room_id',
        'admitting_doctor_id',
        'admitted_at',
        'expected_discharge_date',
        'discharged_at',
        'status',
        'billing_type',
        'payment_clearance',
        'pa_code',
        'pa_code_verified_at',
        'payment_confirmed_at',
        'payment_confirmed_by',
        'invoice_id',
        'reason',
        'diagnosis',
        'discharge_notes',
        'follow_up_date',
        'treatment_summary',
    ];

    protected function casts(): array
    {
        return [
            'admitted_at' => 'datetime',
            'discharged_at' => 'datetime',
            'expected_discharge_date' => 'date',
            'follow_up_date' => 'date',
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

    public function bed(): BelongsTo
    {
        return $this->belongsTo(Bed::class);
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function admittingDoctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admitting_doctor_id');
    }
}
