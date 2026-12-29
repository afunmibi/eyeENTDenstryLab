<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EyeSurgery extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id', 'patient_id', 'surgeon_id', 'surgery_type', 'eye_side',
        'scheduled_date', 'iol_power', 'anesthesia_type', 'cost', 'status',
        'pre_op_notes', 'post_op_notes',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_date' => 'datetime',
            'cost' => 'decimal:2',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function surgeon(): BelongsTo
    {
        return $this->belongsTo(User::class, 'surgeon_id');
    }
}
