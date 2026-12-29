<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Visit extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id', 'visit_number', 'patient_id', 'user_id',
        'visit_type', 'status', 'department_id',
        'arrival_time', 'triage_time', 'treatment_time', 'completed_time',
        'complaint', 'notes', 'pa_code', 'pa_code_source', 'pa_code_received_at',
    ];

    protected function casts(): array
    {
        return [
            'arrival_time' => 'datetime',
            'triage_time' => 'datetime',
            'treatment_time' => 'datetime',
            'completed_time' => 'datetime',
            'pa_code_received_at' => 'datetime',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function triageRecord(): HasOne
    {
        return $this->hasOne(TriageRecord::class);
    }

    public function consultation(): HasOne
    {
        return $this->hasOne(Consultation::class);
    }

    public function consultations(): HasMany
    {
        return $this->hasMany(Consultation::class);
    }

    public function labRequests(): HasMany
    {
        return $this->hasMany(LabRequest::class);
    }

    public function radiologyRequests(): HasMany
    {
        return $this->hasMany(RadiologyRequest::class);
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function admissions(): HasMany
    {
        return $this->hasMany(Admission::class);
    }

    public function eyeExams(): HasMany
    {
        return $this->hasMany(EyeExam::class);
    }

    public function entExams(): HasMany
    {
        return $this->hasMany(EntExam::class);
    }

    public function dentalExams(): HasMany
    {
        return $this->hasMany(DentalExam::class);
    }

    public function physiotherapyExams(): HasMany
    {
        return $this->hasMany(PhysiotherapyExam::class);
    }

    public function psychiatryExams(): HasMany
    {
        return $this->hasMany(PsychiatryExam::class);
    }

    public function cardiologyExams(): HasMany
    {
        return $this->hasMany(CardiologyExam::class);
    }

    public function departmentQueues(): HasMany
    {
        return $this->hasMany(DepartmentQueue::class);
    }
}
