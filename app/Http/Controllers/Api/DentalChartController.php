<?php

namespace App\Http\Controllers\Api;

use App\Models\DentalChart;
use App\Models\Patient;
use Illuminate\Http\Request;

class DentalChartController extends BaseController
{
    public function show($patientId)
    {
        $patient = Patient::find($patientId);
        if (!$patient) return $this->sendError('Patient not found', 404);

        $teeth = DentalChart::with('dentist:id,name')
            ->where('patient_id', $patient->id)
            ->get()
            ->keyBy('tooth_number');

        return $this->sendResponse([
            'patient' => $patient->only(['id', 'patient_id', 'first_name', 'last_name', 'phone']),
            'teeth' => $teeth,
        ], 'Dental chart retrieved successfully');
    }

    public function upsertTooth(Request $request, $patientId)
    {
        $patient = Patient::find($patientId);
        if (!$patient) return $this->sendError('Patient not found', 404);

        $validated = $request->validate([
            'tooth_number' => 'required|string|max:10',
            'condition' => 'required|in:healthy,caries,filled,crown,root_canal,missing,implant,extraction_needed,fractured',
            'surface' => 'nullable|string|max:20',
            'notes' => 'nullable|string|max:1000',
        ]);

        $record = DentalChart::updateOrCreate(
            [
                'patient_id' => $patient->id,
                'tooth_number' => $validated['tooth_number'],
            ],
            [
                'dentist_id' => $request->user()->id,
                'condition' => $validated['condition'],
                'surface' => $validated['surface'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]
        );

        return $this->sendResponse($record->fresh('dentist:id,name'), 'Tooth record saved');
    }
}
