<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OpticalPrescription extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'patient_id', 'doctor_id', 'prescription_number',
        'od_sphere', 'od_cylinder', 'od_axis', 'od_add',
        'os_sphere', 'os_cylinder', 'os_axis', 'os_add',
        'pd_distance', 'pd_near', 'lens_type', 'frame_notes', 'status', 'notes',
    ];

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'doctor_id');
    }
}
