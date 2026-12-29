<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Consultation extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id',
        'visit_id',
        'patient_id',
        'doctor_id',
        'triage_record_id',
        'department_id',
        'chief_complaint',
        'history_of_present_illness',
        'physical_examination',
        'diagnosis',
        'treatment_plan',
        'recommend_admission',
        'admission_reason',
        'notes',
        'status',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'recommend_admission' => 'boolean',
            'started_at' => 'datetime',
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

    public function triageRecord(): BelongsTo
    {
        return $this->belongsTo(TriageRecord::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function diagnoses(): HasMany
    {
        return $this->hasMany(Diagnosis::class);
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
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

    public function radiotherapyTreatments(): HasMany
    {
        return $this->hasMany(RadiotherapyTreatment::class);
    }
}
