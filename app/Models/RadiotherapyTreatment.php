<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class RadiotherapyTreatment extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'consultation_id', 'patient_id', 'oncologist_id', 'visit_id',
        'diagnosis', 'tumor_site', 'histology', 'stage',
        'treatment_intent', 'total_dose', 'fractions', 'dose_per_fraction',
        'treatment_plan', 'notes'
    ];

    public function consultation()
    {
        return $this->belongsTo(Consultation::class);
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }

    public function oncologist()
    {
        return $this->belongsTo(User::class, 'oncologist_id');
    }

    public function visit()
    {
        return $this->belongsTo(Visit::class);
    }

    public function sessions()
    {
        return $this->hasMany(RadiotherapySession::class);
    }
}
