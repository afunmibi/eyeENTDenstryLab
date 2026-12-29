<?php

namespace App\Http\Controllers\Api;

use App\Models\EyeSurgery;
use App\Models\Patient;
use Illuminate\Http\Request;

class EyeSurgeryController extends BaseController
{
    public function index(Request $request)
    {
        $query = EyeSurgery::with(['patient:id,hospital_id,first_name,last_name', 'surgeon:id,name']);
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        return $this->sendResponse($query->latest('scheduled_date')->paginate(20), 'Eye surgeries retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'surgery_type' => 'required|string|max:255',
            'eye_side' => 'required|in:OD,OS,OU',
            'scheduled_date' => 'required|date',
            'iol_power' => 'nullable|string|max:50',
            'anesthesia_type' => 'nullable|string|max:100',
            'cost' => 'nullable|numeric|min:0',
            'pre_op_notes' => 'nullable|string|max:1000',
            'post_op_notes' => 'nullable|string|max:1000',
        ]);

        if (!Patient::where('id', $validated['patient_id'])->exists()) {
            return $this->sendError('Patient not found', 422);
        }

        $surgery = EyeSurgery::create(array_merge($validated, [
            'surgeon_id' => $request->user()->id,
            'cost' => (float) ($validated['cost'] ?? 0),
            'status' => 'scheduled',
        ]));

        return $this->sendResponse($surgery->fresh(['patient:id,hospital_id,first_name,last_name', 'surgeon:id,name']), 'Eye surgery scheduled', 201);
    }

    public function updateStatus(Request $request, $id)
    {
        $surgery = EyeSurgery::find($id);
        if (!$surgery) return $this->sendError('Surgery record not found', 404);

        $validated = $request->validate([
            'status' => 'required|in:scheduled,in_progress,completed,cancelled',
            'post_op_notes' => 'nullable|string|max:1000',
        ]);

        $surgery->update($validated);
        return $this->sendResponse($surgery->fresh(['patient:id,hospital_id,first_name,last_name', 'surgeon:id,name']), 'Eye surgery updated');
    }
}
