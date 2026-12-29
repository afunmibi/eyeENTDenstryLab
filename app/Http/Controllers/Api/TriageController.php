<?php

namespace App\Http\Controllers\Api;

use App\Models\Department;
use App\Models\DepartmentQueue;
use App\Models\Patient;
use App\Models\TriageRecord;
use App\Models\Visit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TriageController extends BaseController
{
    public function summary()
    {
        $today = now()->toDateString();

        return $this->sendResponse([
            'today_total' => TriageRecord::whereDate('created_at', $today)->count(),
            'emergency_count' => TriageRecord::where('priority', 'emergency')->whereDate('created_at', $today)->count(),
            'urgent_count' => TriageRecord::where('priority', 'urgent')->whereDate('created_at', $today)->count(),
            'normal_count' => TriageRecord::where('priority', 'normal')->whereDate('created_at', $today)->count(),
            'all_time_total' => TriageRecord::count(),
        ], 'Triage summary retrieved successfully');
    }

    public function index(Request $request)
    {
        $query = TriageRecord::with([
            'patient:id,hospital_id,first_name,last_name,gender,phone',
            'visit:id,visit_number,visit_type,status',
            'nurse:id,name',
        ]);

        if ($request->filled('priority')) {
            $query->where('priority', $request->priority);
        }

        if ($request->filled('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }

        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('symptoms', 'like', "%{$s}%")
                  ->orWhere('notes', 'like', "%{$s}%")
                  ->orWhereHas('patient', function ($pq) use ($s) {
                      $pq->where('first_name', 'like', "%{$s}%")
                         ->orWhere('last_name', 'like', "%{$s}%")
                         ->orWhere('hospital_id', 'like', "%{$s}%");
                  });
            });
        }

        // Order emergencies first when requested, otherwise newest first
        if ($request->boolean('prioritize')) {
            $query->orderByRaw("CASE priority WHEN 'emergency' THEN 1 WHEN 'urgent' THEN 2 ELSE 3 END")
                  ->latest();
        } else {
            $query->latest();
        }

        return $this->sendResponse($query->paginate(20), 'Triage records retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'visit_id' => 'nullable|integer',
            'temperature' => 'nullable|numeric|min:30|max:45',
            'blood_pressure_systolic' => 'nullable|integer|min:40|max:300',
            'blood_pressure_diastolic' => 'nullable|integer|min:20|max:200',
            'pulse_rate' => 'nullable|integer|min:20|max:250',
            'respiratory_rate' => 'nullable|integer|min:5|max:80',
            'weight' => 'nullable|numeric|min:0.5|max:400',
            'height' => 'nullable|numeric|min:20|max:260',
            'oxygen_saturation' => 'nullable|numeric|min:40|max:100',
            'pain_level' => 'nullable|integer|min:0|max:10',
            'priority' => 'required|in:emergency,urgent,normal',
            'symptoms' => 'nullable|string|max:2000',
            'notes' => 'nullable|string|max:2000',
            'send_to_queue' => 'boolean',
            'department_id' => 'nullable|integer',
        ]);

        $patient = Patient::find($validated['patient_id']);
        if (!$patient) {
            return $this->sendError('Patient not found', 422);
        }

        // Clamp SpO2 to 99.9 if column is decimal(3,1) to avoid strict MySQL overflow
        $spo2 = isset($validated['oxygen_saturation']) && $validated['oxygen_saturation'] !== null
            ? min(99.9, (float) $validated['oxygen_saturation'])
            : null;

        $record = DB::transaction(function () use ($validated, $request, $patient, $spo2) {
            // Scenario 1: Existing visit vs. Scenario 2: Walk-in / Emergency without prior visit
            $visit = null;
            if (!empty($validated['visit_id'])) {
                $visit = Visit::find($validated['visit_id']);
            }
            if (!$visit) {
                $visit = Visit::create([
                    'patient_id' => $patient->id,
                    'branch_id' => $request->user()?->branch_id,
                    'visit_number' => 'VIS-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)),
                    'visit_type' => $validated['priority'] === 'emergency' ? 'emergency' : 'opd',
                    'status' => 'waiting',
                    'arrival_time' => now(),
                    'triage_time' => now(),
                    'chief_complaint' => $validated['symptoms'] ?? null,
                ]);
            } else {
                $visit->update([
                    'triage_time' => now(),
                    'chief_complaint' => $visit->chief_complaint ?: ($validated['symptoms'] ?? null),
                ]);
            }

            $triage = TriageRecord::create([
                'branch_id' => $visit->branch_id ?? $request->user()?->branch_id,
                'visit_id' => $visit->id,
                'patient_id' => $patient->id,
                'nurse_id' => $request->user()->id,
                'temperature' => $validated['temperature'] ?? null,
                'blood_pressure_systolic' => $validated['blood_pressure_systolic'] ?? null,
                'blood_pressure_diastolic' => $validated['blood_pressure_diastolic'] ?? null,
                'pulse_rate' => $validated['pulse_rate'] ?? null,
                'respiratory_rate' => $validated['respiratory_rate'] ?? null,
                'weight' => $validated['weight'] ?? null,
                'height' => $validated['height'] ?? null,
                'oxygen_saturation' => $spo2,
                'pain_level' => $validated['pain_level'] ?? null,
                'priority' => $validated['priority'],
                'symptoms' => $validated['symptoms'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            // Scenario 3: Auto-send triaged patient directly to Doctor/Department Queue
            if ($request->boolean('send_to_queue', false)) {
                $dept = !empty($validated['department_id'])
                    ? Department::find($validated['department_id'])
                    : Department::first();

                if ($dept) {
                    $nextNum = (int) DepartmentQueue::where('department_id', $dept->id)
                        ->whereDate('created_at', now()->toDateString())
                        ->max('queue_number') + 1;

                    DepartmentQueue::create([
                        'visit_id' => $visit->id,
                        'patient_id' => $patient->id,
                        'department_id' => $dept->id,
                        'queue_number' => $nextNum,
                        'priority' => $validated['priority'],
                        'status' => 'waiting',
                        'notes' => $validated['symptoms'] ?? 'Triaged by Nurse',
                    ]);
                }
            }

            return $triage;
        });

        return $this->sendResponse(
            $record->fresh(['patient:id,hospital_id,first_name,last_name,gender,phone', 'visit:id,visit_number,visit_type,status', 'nurse:id,name']),
            'Triage & vitals recorded successfully',
            201
        );
    }

    public function update(Request $request, $id)
    {
        $record = TriageRecord::find($id);
        if (!$record) return $this->sendError('Triage record not found', 404);

        $validated = $request->validate([
            'temperature' => 'nullable|numeric|min:30|max:45',
            'blood_pressure_systolic' => 'nullable|integer|min:40|max:300',
            'blood_pressure_diastolic' => 'nullable|integer|min:20|max:200',
            'pulse_rate' => 'nullable|integer|min:20|max:250',
            'respiratory_rate' => 'nullable|integer|min:5|max:80',
            'weight' => 'nullable|numeric|min:0.5|max:400',
            'height' => 'nullable|numeric|min:20|max:260',
            'oxygen_saturation' => 'nullable|numeric|min:40|max:100',
            'pain_level' => 'nullable|integer|min:0|max:10',
            'priority' => 'sometimes|in:emergency,urgent,normal',
            'symptoms' => 'nullable|string|max:2000',
            'notes' => 'nullable|string|max:2000',
        ]);

        if (isset($validated['oxygen_saturation']) && $validated['oxygen_saturation'] !== null) {
            $validated['oxygen_saturation'] = min(99.9, (float) $validated['oxygen_saturation']);
        }

        $record->update($validated);

        return $this->sendResponse(
            $record->fresh(['patient:id,hospital_id,first_name,last_name,gender,phone', 'visit:id,visit_number,visit_type,status', 'nurse:id,name']),
            'Triage record updated successfully'
        );
    }
}
