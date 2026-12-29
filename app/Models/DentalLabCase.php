<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DentalLabCase extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'patient_id',
        'dentist_id',
        'case_number',
        'lab_name',
        'case_type',
        'tooth_numbers',
        'shade',
        'sent_date',
        'due_date',
        'cost',
        'status',
        'instructions',
    ];

    protected function casts(): array
    {
        return [
            'sent_date' => 'date',
            'due_date' => 'date',
            'cost' => 'decimal:2',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function dentist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dentist_id');
    }
}
