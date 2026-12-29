<?php

namespace App\Http\Controllers\Api;

use App\Models\LabTest;
use App\Support\BillingClearance;
use App\Models\LabRequest;
use App\Models\LabResult;
use Illuminate\Http\Request;

class LabController extends BaseController
{
    public function index(Request $request)
    {
        $tests = LabTest::orderBy('name')->paginate(50);
        return $this->sendResponse($tests, 'Lab tests retrieved successfully');
    }

    public function storeTest(Request $request)
    {
        $request->merge([
            'code' => $request->filled('code') ? $request->code : 'LAB-' . strtoupper(\Illuminate\Support\Str::random(6)),
            'category' => $request->filled('category') ? $request->category : 'General',
        ]);

        $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:lab_tests,code',
            'category' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'sample_type' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'turnaround_hours' => 'nullable|integer|min:1',
        ]);

        $test = LabTest::create($request->all());
        return $this->sendResponse($test, 'Lab test created successfully', 201);
    }

    public function updateTest(Request $request, $id)
    {
        $test = LabTest::findOrFail($id);
        $request->validate([
            'name' => 'sometimes|string|max:255',
            'code' => 'sometimes|string|max:50|unique:lab_tests,code,' . $id,
            'category' => 'sometimes|string|max:255',
            'price' => 'sometimes|numeric|min:0',
            'sample_type' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'turnaround_hours' => 'nullable|integer|min:1',
        ]);
        $test->update($request->all());
        return $this->sendResponse($test->fresh(), 'Lab test updated successfully');
    }

    public function destroyTest($id)
    {
        $test = LabTest::findOrFail($id);
        $test->delete();
        return $this->sendResponse(null, 'Lab test deleted successfully');
    }

    public function requests(Request $request)
    {
        $query = LabRequest::with(['visit.patient', 'labTest', 'doctor']);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }
        if ($request->has('visit_id')) {
            $query->where('visit_id', $request->visit_id);
        }
        if ($request->has('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }
        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }
        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $requests = $query->latest()->paginate(20);
        return $this->sendResponse($requests, 'Lab requests retrieved successfully');
    }

    public function storeRequest(Request $request)
    {
        $request->validate([
            'visit_id' => 'required|exists:visits,id',
            'patient_id' => 'required|exists:patients,id',
            'lab_test_id' => 'required|exists:lab_tests,id',
            'clinical_notes' => 'nullable|string',
            'priority' => 'nullable|in:routine,urgent,stat',
        ]);

        $data = $request->all();
        $data['doctor_id'] = $request->user()->id;
        $data['status'] = 'pending';

        $labRequest = LabRequest::create($data);
        return $this->sendResponse($labRequest->load('visit.patient', 'labTest'), 'Lab request created successfully', 201);
    }

    public function showRequest($id)
    {
        $labRequest = LabRequest::with(['visit.patient', 'labTest', 'doctor', 'labTechnician', 'labResult'])->find($id);
        if (!$labRequest) {
            return $this->sendError('Lab request not found', 404);
        }
        return $this->sendResponse($labRequest, 'Lab request retrieved successfully');
    }

    public function confirmClearance(Request $request, $id)
    {
        $labRequest = LabRequest::find($id);
        if (!$labRequest) return $this->sendError('Lab request not found', 404);

        $res = BillingClearance::confirm($labRequest, $request);
        if (!$res['ok']) return $this->sendError($res['message'], 422);

        return $this->sendResponse($labRequest->fresh()->load('visit.patient', 'labTest'), 'Payment / PA code clearance confirmed');
    }

    public function updateStatus(Request $request, $id)
    {
        $labRequest = LabRequest::with('patient')->findOrFail($id);
        $request->validate([
            'status' => 'required|in:pending,sample_collected,in_progress,processing,completed,cancelled',
        ]);

        if (in_array($request->status, ['sample_collected', 'in_progress', 'processing', 'completed'], true)) {
            $check = BillingClearance::check($labRequest);
            if (!$check['allowed']) {
                return $this->sendError($check['reason'], 422);
            }
        }

        $data = ['status' => $request->status];
        if (in_array($request->status, ['in_progress', 'processing'], true)) {
            $data['lab_technician_id'] = $request->user()->id;
        }
        if ($request->status === 'completed') {
            $data['completed_at'] = now();
        }

        $labRequest->update($data);
        return $this->sendResponse($labRequest->fresh()->load('visit.patient', 'labTest'), 'Lab request status updated');
    }

    public function uploadResult(Request $request, $id)
    {
        $labRequest = LabRequest::with('patient')->findOrFail($id);

        $check = BillingClearance::check($labRequest);
        if (!$check['allowed']) {
            return $this->sendError($check['reason'], 422);
        }

        $request->validate([
            'results' => 'required_without:result|string',
            'result' => 'required_without:results|string',
            'reference_range' => 'nullable|string',
            'interpretation' => 'nullable|string',
        ]);

        $resultData = [
            'lab_request_id' => $labRequest->id,
            'technician_id' => $request->user()->id,
            'results' => $request->input('results', $request->input('result')),
            'reference_range' => $request->reference_range,
            'interpretation' => $request->interpretation,
            'status' => 'final',
        ];

        LabResult::create($resultData);
        $labRequest->update(['status' => 'completed', 'completed_at' => now()]);

        return $this->sendResponse($labRequest->fresh()->load('labResult'), 'Lab result uploaded successfully');
    }
}
