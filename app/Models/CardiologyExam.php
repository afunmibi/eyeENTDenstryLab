<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class CardiologyExam extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'consultation_id', 'patient_id', 'cardiologist_id', 'visit_id',
        'ecg_findings', 'echocardiogram_findings', 'stress_test_findings',
        'cardiac_biomarkers', 'diagnosis', 'treatment_plan',
        'medication_prescribed', 'notes'
    ];

    public function consultation()
    {
        return $this->belongsTo(Consultation::class);
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }

    public function cardiologist()
    {
        return $this->belongsTo(User::class, 'cardiologist_id');
    }

    public function visit()
    {
        return $this->belongsTo(Visit::class);
    }
}
