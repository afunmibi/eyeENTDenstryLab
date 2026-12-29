<?php

namespace App\Http\Controllers\Api;

use App\Models\DentalLabCase;
use App\Models\Patient;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DentalLabCaseController extends BaseController
{
    public function index(Request $request)
    {
        $query = DentalLabCase::with(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name']);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('case_number', 'like', "%{$s}%")
                  ->orWhere('lab_name', 'like', "%{$s}%")
                  ->orWhere('case_type', 'like', "%{$s}%");
            });
        }

        return $this->sendResponse($query->latest()->paginate(20), 'Dental lab cases retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'lab_name' => 'required|string|max:255',
            'case_type' => 'required|string|max:100',
            'tooth_numbers' => 'nullable|string|max:100',
            'shade' => 'nullable|string|max:50',
            'sent_date' => 'nullable|date',
            'due_date' => 'nullable|date',
            'cost' => 'nullable|numeric|min:0',
            'status' => 'nullable|in:pending,sent,received,fitted,cancelled',
            'instructions' => 'nullable|string|max:1000',
        ]);

        if (!Patient::where('id', $validated['patient_id'])->exists()) {
            return $this->sendError('Patient not found', 422);
        }

        $case = DentalLabCase::create([
            'patient_id' => $validated['patient_id'],
            'dentist_id' => $request->user()->id,
            'case_number' => 'DLAB-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)),
            'lab_name' => $validated['lab_name'],
            'case_type' => $validated['case_type'],
            'tooth_numbers' => $validated['tooth_numbers'] ?? null,
            'shade' => $validated['shade'] ?? null,
            'sent_date' => $validated['sent_date'] ?? now()->toDateString(),
            'due_date' => $validated['due_date'] ?? null,
            'cost' => (float) ($validated['cost'] ?? 0),
            'status' => $validated['status'] ?? 'sent',
            'instructions' => $validated['instructions'] ?? null,
        ]);

        return $this->sendResponse($case->fresh(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name']), 'Dental lab case created', 201);
    }

    public function updateStatus(Request $request, $id)
    {
        $case = DentalLabCase::find($id);
        if (!$case) return $this->sendError('Dental lab case not found', 404);

        $validated = $request->validate([
            'status' => 'required|in:pending,sent,received,fitted,cancelled',
        ]);

        $case->update(['status' => $validated['status']]);
        return $this->sendResponse($case->fresh(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name']), 'Dental lab case updated');
    }
}
