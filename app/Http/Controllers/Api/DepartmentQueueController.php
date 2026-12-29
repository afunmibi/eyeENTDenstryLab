<?php

namespace App\Http\Controllers\Api;

use App\Models\DepartmentQueue;
use App\Models\Visit;
use Illuminate\Http\Request;

class DepartmentQueueController extends BaseController
{
    public function index(Request $request)
    {
        $query = DepartmentQueue::with('visit.patient', 'department');

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $queues = $query->orderBy('created_at')->orderBy('id')->get();

        return $this->sendResponse($queues, 'Queue retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'visit_id' => 'required|exists:visits,id',
            'department_id' => 'required|exists:departments,id',
            'priority' => 'nullable|in:emergency,urgent,normal',
            'notes' => 'nullable|string',
        ]);

        $visit = Visit::find($request->visit_id);
        $departmentId = $request->department_id;

        $existing = DepartmentQueue::where('visit_id', $visit->id)
            ->where('department_id', $departmentId)
            ->whereIn('status', ['waiting', 'called', 'in_progress'])
            ->first();

        if ($existing) {
            return $this->sendError('Patient already in queue', 409);
        }

        $todayCount = DepartmentQueue::where('department_id', $departmentId)
            ->whereDate('created_at', today())
            ->count();

        $queue = DepartmentQueue::create([
            'visit_id' => $visit->id,
            'patient_id' => $visit->patient_id,
            'department_id' => $departmentId,
            'queue_number' => 'Q-' . str_pad((string) ($todayCount + 1), 3, '0', STR_PAD_LEFT),
            'priority' => $request->input('priority', 'normal'),
            'status' => 'waiting',
            'notes' => $request->notes,
        ]);

        $visit->update(['status' => 'in_consultation']);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Patient added to queue', 201);
    }

    public function nextPatient(Request $request, $departmentId)
    {
        $queue = DepartmentQueue::where('department_id', $departmentId)
            ->where('status', 'waiting')
            ->orderBy('created_at')
            ->orderBy('id')
            ->first();

        if (!$queue) {
            return $this->sendError('No patients in queue', 404);
        }

        $queue->update(['status' => 'called', 'called_at' => now()]);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Next patient retrieved');
    }

    public function callPatient(Request $request, $id)
    {
        $queue = DepartmentQueue::find($id);

        if (!$queue) {
            return $this->sendError('Queue entry not found', 404);
        }

        $queue->update(['status' => 'called', 'called_at' => now()]);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Patient called');
    }

    public function startPatient(Request $request, $id)
    {
        $queue = DepartmentQueue::find($id);

        if (!$queue) {
            return $this->sendError('Queue entry not found', 404);
        }

        $queue->update([
            'status' => 'in_progress',
            'started_at' => now(),
            'assigned_to' => $request->user()->id,
        ]);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Patient consultation started');
    }

    public function completePatient(Request $request, $id)
    {
        $queue = DepartmentQueue::find($id);

        if (!$queue) {
            return $this->sendError('Queue entry not found', 404);
        }

        $queue->update(['status' => 'completed', 'completed_at' => now()]);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Patient completed');
    }

    public function skipPatient(Request $request, $id)
    {
        $queue = DepartmentQueue::find($id);

        if (!$queue) {
            return $this->sendError('Queue entry not found', 404);
        }

        $queue->update(['status' => 'skipped']);

        return $this->sendResponse($queue->load('visit.patient', 'department'), 'Patient skipped');
    }
}
