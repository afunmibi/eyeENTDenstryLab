<?php

namespace App\Http\Controllers\Api;

use App\Models\OpticalPrescription;
use App\Models\Patient;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class OpticalPrescriptionController extends BaseController
{
    public function index(Request $request)
    {
        $query = OpticalPrescription::with(['patient:id,hospital_id,first_name,last_name,phone', 'doctor:id,name']);
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        return $this->sendResponse($query->latest()->paginate(20), 'Optical prescriptions retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'od_sphere' => 'nullable|string|max:20',
            'od_cylinder' => 'nullable|string|max:20',
            'od_axis' => 'nullable|string|max:20',
            'od_add' => 'nullable|string|max:20',
            'os_sphere' => 'nullable|string|max:20',
            'os_cylinder' => 'nullable|string|max:20',
            'os_axis' => 'nullable|string|max:20',
            'os_add' => 'nullable|string|max:20',
            'pd_distance' => 'nullable|string|max:20',
            'pd_near' => 'nullable|string|max:20',
            'lens_type' => 'nullable|string|max:50',
            'frame_notes' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        if (!Patient::where('id', $validated['patient_id'])->exists()) {
            return $this->sendError('Patient not found', 422);
        }

        $rx = OpticalPrescription::create(array_merge($validated, [
            'doctor_id' => $request->user()->id,
            'prescription_number' => 'OPT-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)),
            'lens_type' => $validated['lens_type'] ?? 'single_vision',
            'status' => 'prescribed',
        ]));

        return $this->sendResponse($rx->fresh(['patient:id,hospital_id,first_name,last_name,phone', 'doctor:id,name']), 'Optical prescription created', 201);
    }

    public function updateStatus(Request $request, $id)
    {
        $rx = OpticalPrescription::find($id);
        if (!$rx) return $this->sendError('Optical prescription not found', 404);

        $validated = $request->validate([
            'status' => 'required|in:prescribed,ordered,dispensed',
        ]);
        $rx->update(['status' => $validated['status']]);

        return $this->sendResponse($rx->fresh(['patient:id,hospital_id,first_name,last_name,phone', 'doctor:id,name']), 'Optical prescription updated');
    }
}
