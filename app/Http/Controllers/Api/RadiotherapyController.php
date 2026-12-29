<?php

namespace App\Http\Controllers\Api;

use App\Models\RadiotherapyTreatment;
use App\Models\RadiotherapySession;
use Illuminate\Http\Request;

class RadiotherapyController extends BaseController
{
    public function index(Request $request)
    {
        $query = RadiotherapyTreatment::with('patient', 'doctor');

        if ($request->has('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $treatments = $query->latest()->paginate(20);

        return $this->sendResponse($treatments, 'Radiotherapy treatments retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'patient_id' => 'required|exists:patients,id',
            'diagnosis' => 'required|string',
            'site' => 'required|string|max:255',
            'total_dose' => 'required|numeric|min:0',
            'fractions' => 'required|integer|min:1',
            'dose_per_fraction' => 'required|numeric|min:0',
            'start_date' => 'required|date',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['doctor_id'] = $request->user()->id;
        $data['status'] = 'planned';

        $treatment = RadiotherapyTreatment::create($data);

        return $this->sendResponse($treatment->load('patient', 'doctor'), 'Treatment plan created successfully', 201);
    }

    public function show($id)
    {
        $treatment = RadiotherapyTreatment::with(['patient', 'doctor', 'sessions'])->find($id);

        if (!$treatment) {
            return $this->sendError('Treatment not found', 404);
        }

        return $this->sendResponse($treatment, 'Treatment retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $treatment = RadiotherapyTreatment::find($id);

        if (!$treatment) {
            return $this->sendError('Treatment not found', 404);
        }

        $request->validate([
            'total_dose' => 'sometimes|numeric|min:0',
            'fractions' => 'sometimes|integer|min:1',
            'dose_per_fraction' => 'sometimes|numeric|min:0',
            'status' => 'sometimes|in:planned,in_progress,completed,on_hold,cancelled',
            'notes' => 'nullable|string',
        ]);

        $treatment->update($request->all());

        return $this->sendResponse($treatment->fresh()->load('patient', 'doctor'), 'Treatment updated successfully');
    }

    public function sessions($id)
    {
        $treatment = RadiotherapyTreatment::find($id);

        if (!$treatment) {
            return $this->sendError('Treatment not found', 404);
        }

        $sessions = $treatment->sessions()->orderBy('session_number')->get();

        return $this->sendResponse($sessions, 'Treatment sessions retrieved successfully');
    }

    public function storeSession(Request $request, $id)
    {
        $treatment = RadiotherapyTreatment::find($id);

        if (!$treatment) {
            return $this->sendError('Treatment not found', 404);
        }

        $request->validate([
            'session_date' => 'required|date',
            'dose_delivered' => 'required|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        $nextNumber = $treatment->sessions()->max('session_number') + 1;

        $session = RadiotherapySession::create([
            'radiotherapy_treatment_id' => $treatment->id,
            'session_number' => $nextNumber,
            'session_date' => $request->session_date,
            'dose_delivered' => $request->dose_delivered,
            'notes' => $request->notes,
            'administered_by' => $request->user()->id,
        ]);

        $totalDelivered = $treatment->sessions()->sum('dose_delivered');
        if ($totalDelivered >= $treatment->total_dose) {
            $treatment->update(['status' => 'completed']);
        } elseif ($treatment->status === 'planned') {
            $treatment->update(['status' => 'in_progress']);
        }

        return $this->sendResponse($session, 'Session recorded successfully', 201);
    }
}
