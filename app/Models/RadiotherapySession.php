<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class RadiotherapySession extends Model
{
    use HasFactory, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'radiotherapy_treatment_id', 'patient_id', 'session_number',
        'date', 'dose_delivered', 'status', 'notes'
    ];

    protected $casts = [
        'date' => 'date',
    ];

    public function radiotherapyTreatment()
    {
        return $this->belongsTo(RadiotherapyTreatment::class);
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }
}
