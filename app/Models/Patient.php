<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Patient extends Model
{
    use HasFactory, SoftDeletes, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'branch_id', 'hospital_id', 'first_name', 'last_name',
        'date_of_birth', 'gender', 'marital_status', 'phone', 'email',
        'occupation', 'nationality', 'state_of_origin', 'address',
        'passport_photo', 'emergency_contact_name', 'emergency_contact_phone',
        'emergency_contact_relationship', 'blood_group', 'genotype',
        'allergies', 'medical_history', 'patient_type', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date',
            'is_active' => 'boolean',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class);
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

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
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

    public function radiotherapyTreatments(): HasMany
    {
        return $this->hasMany(RadiotherapyTreatment::class);
    }

    public function getFullNameAttribute(): string
    {
        return $this->first_name . ' ' . $this->last_name;
    }
}
