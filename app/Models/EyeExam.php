<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EyeExam extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'consultation_id',
        'patient_id',
        'doctor_id',
        'visit_id',
        'visual_acuity_right',
        'visual_acuity_left',
        'intraocular_pressure_right',
        'intraocular_pressure_left',
        'refraction_right',
        'refraction_left',
        'slit_lamp_findings',
        'fundoscopy_findings',
        'diagnosis',
        'treatment_plan',
        'spectacle_prescription',
        'notes',
    ];

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class);
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }

    public function visit(): BelongsTo
    {
        return $this->belongsTo(Visit::class);
    }
}
