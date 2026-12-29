<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PsychiatryExam extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'consultation_id',
        'patient_id',
        'psychiatrist_id',
        'visit_id',
        'mental_status_exam',
        'mood_affect',
        'thought_process',
        'cognitive_assessment',
        'risk_assessment',
        'diagnosis',
        'diagnosis_code',
        'treatment_plan',
        'medication_prescribed',
        'therapy_recommendations',
        'follow_up_plan',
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

    public function psychiatrist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'psychiatrist_id');
    }

    public function visit(): BelongsTo
    {
        return $this->belongsTo(Visit::class);
    }
}
