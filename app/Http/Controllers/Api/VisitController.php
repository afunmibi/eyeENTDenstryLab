<?php

namespace App\Http\Controllers\Api;

use App\Models\Visit;
use Illuminate\Http\Request;

class VisitController extends BaseController
{
    public function index(Request $request)
    {
        $query = Visit::query();

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        if ($request->has('date_from')) {
            $query->whereDate('arrival_time', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('arrival_time', '<=', $request->date_to);
        }

        $visits = $query->with('patient')->latest()->paginate(20);

        return $this->sendResponse($visits, 'Visits retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'patient_id' => 'required|exists:patients,id',
            'department_id' => 'sometimes|exists:departments,id',
            'visit_type' => 'required|in:outpatient,inpatient,emergency',
            'complaint' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $lastId = Visit::max('id') ?? 0;
        $visitNumber = 'VIS-' . date('Ymd') . '-' . str_pad($lastId + 1, 4, '0', STR_PAD_LEFT);

        $data = $request->all();
        $data['visit_number'] = $visitNumber;
        $data['arrival_time'] = now();
        $data['user_id'] = $request->user()->id;

        $visit = Visit::create($data);

        return $this->sendResponse($visit->load('patient'), 'Visit created successfully', 201);
    }

    public function show($id)
    {
        $visit = Visit::with([
            'patient',
            'triageRecord',
            'consultation',
            'labRequests.labTest',
            'labRequests.labResult',
            'radiologyRequests.radiologyTest',
            'radiologyRequests.radiologyResult',
        ])->find($id);

        if (!$visit) {
            return $this->sendError('Visit not found', 404);
        }

        return $this->sendResponse($visit, 'Visit retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $visit = Visit::find($id);

        if (!$visit) {
            return $this->sendError('Visit not found', 404);
        }

        $request->validate([
            'department_id' => 'sometimes|exists:departments,id',
            'status' => 'sometimes|in:registered,triaging,in_treatment,completed,cancelled',
            'visit_type' => 'sometimes|in:outpatient,inpatient,emergency',
            'complaint' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $visit->update($request->all());

        return $this->sendResponse($visit->fresh()->load('patient'), 'Visit updated successfully');
    }

    public function destroy($id)
    {
        $visit = Visit::find($id);

        if (!$visit) {
            return $this->sendError('Visit not found', 404);
        }

        $visit->delete();

        return $this->sendResponse(null, 'Visit deleted successfully');
    }
}
