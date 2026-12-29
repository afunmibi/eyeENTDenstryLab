<?php

namespace App\Http\Controllers\Api;

use App\Models\RadiologyTest;
use App\Support\BillingClearance;
use App\Models\RadiologyRequest;
use Illuminate\Http\Request;

class RadiologyController extends BaseController
{
    public function index(Request $request)
    {
        $tests = RadiologyTest::orderBy('name')->paginate(50);

        return $this->sendResponse($tests, 'Radiology tests retrieved successfully');
    }

    public function storeTest(Request $request)
    {
        $request->merge([
            'code' => $request->filled('code') ? $request->code : 'RAD-' . strtoupper(\Illuminate\Support\Str::random(6)),
            'category' => $request->filled('category') ? $request->category : 'General',
        ]);

        $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:radiology_tests,code',
            'category' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'description' => 'nullable|string',
            'preparation_instructions' => 'nullable|string',
        ]);

        $test = RadiologyTest::create($request->all());

        return $this->sendResponse($test, 'Radiology test created successfully', 201);
    }

    public function show($id)
    {
        $test = RadiologyTest::find($id);

        if (!$test) {
            return $this->sendError('Radiology test not found', 404);
        }

        return $this->sendResponse($test, 'Radiology test retrieved successfully');
    }

    public function updateTest(Request $request, $id)
    {
        $test = RadiologyTest::find($id);

        if (!$test) {
            return $this->sendError('Radiology test not found', 404);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'code' => 'sometimes|string|max:50|unique:radiology_tests,code,' . $id,
            'category' => 'sometimes|string|max:255',
            'price' => 'sometimes|numeric|min:0',
            'description' => 'nullable|string',
            'preparation_instructions' => 'nullable|string',
        ]);

        $test->update($request->all());

        return $this->sendResponse($test->fresh(), 'Radiology test updated successfully');
    }

    public function destroyTest($id)
    {
        $test = RadiologyTest::find($id);

        if (!$test) {
            return $this->sendError('Radiology test not found', 404);
        }

        $test->delete();

        return $this->sendResponse(null, 'Radiology test deleted successfully');
    }

    public function requests(Request $request)
    {
        $query = RadiologyRequest::with(['visit.patient', 'radiologyTest', 'requester']);

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('visit_id')) {
            $query->where('visit_id', $request->visit_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $requests = $query->latest()->paginate(20);

        return $this->sendResponse($requests, 'Radiology requests retrieved successfully');
    }

    public function storeRequest(Request $request)
    {
        $request->validate([
            'visit_id' => 'required|exists:visits,id',
            'radiology_test_id' => 'required|exists:radiology_tests,id',
            'notes' => 'nullable|string',
            'priority' => 'required|in:routine,urgent,stat',
        ]);

        $data = $request->all();
        $data['requested_by'] = $request->user()->id;
        $data['status'] = 'pending';

        $radiologyRequest = RadiologyRequest::create($data);

        return $this->sendResponse($radiologyRequest->load('visit.patient', 'radiologyTest'), 'Radiology request created successfully', 201);
    }

    public function showRequest($id)
    {
        $radiologyRequest = RadiologyRequest::with(['visit.patient', 'radiologyTest', 'requester', 'technician', 'results'])->find($id);

        if (!$radiologyRequest) {
            return $this->sendError('Radiology request not found', 404);
        }

        return $this->sendResponse($radiologyRequest, 'Radiology request retrieved successfully');
    }

    public function confirmClearance(Request $request, $id)
    {
        $radiologyRequest = RadiologyRequest::find($id);
        if (!$radiologyRequest) return $this->sendError('Radiology request not found', 404);

        $res = BillingClearance::confirm($radiologyRequest, $request);
        if (!$res['ok']) return $this->sendError($res['message'], 422);

        return $this->sendResponse($radiologyRequest->fresh()->load('visit.patient', 'radiologyTest'), 'Payment / PA code clearance confirmed');
    }

    public function updateStatus(Request $request, $id)
    {
        $radiologyRequest = RadiologyRequest::with('patient')->find($id);

        if (!$radiologyRequest) {
            return $this->sendError('Radiology request not found', 404);
        }

        $request->validate([
            'status' => 'required|in:pending,scheduled,in_progress,completed,cancelled',
        ]);

        if (in_array($request->status, ['in_progress', 'completed'], true)) {
            $check = BillingClearance::check($radiologyRequest);
            if (!$check['allowed']) {
                return $this->sendError($check['reason'], 422);
            }
        }

        $data = ['status' => $request->status];

        if ($request->status === 'in_progress') {
            $data['radiologist_id'] = $request->user()->id;
        }

        if ($request->status === 'completed') {
            $data['completed_at'] = now();
        }

        $radiologyRequest->update($data);

        return $this->sendResponse($radiologyRequest->fresh()->load('visit.patient', 'radiologyTest'), 'Radiology request status updated');
    }

    public function uploadResult(Request $request, $id)
    {
        $radiologyRequest = RadiologyRequest::with('patient')->find($id);

        if (!$radiologyRequest) {
            return $this->sendError('Radiology request not found', 404);
        }

        $check = BillingClearance::check($radiologyRequest);
        if (!$check['allowed']) {
            return $this->sendError($check['reason'], 422);
        }

        $request->validate([
            'findings' => 'required_without:result|string',
            'result' => 'required_without:findings|string',
            'impression' => 'nullable|string',
            'report' => 'nullable|string',
            'images' => 'nullable|array',
            'images.*' => 'file|max:20480',
            'notes' => 'nullable|string',
        ]);

        $resultData = [
            'findings' => $request->input('findings', $request->input('result')),
            'impression' => $request->impression,
            'report' => $request->report,
            'notes' => $request->notes,
        ];

        if ($request->hasFile('images')) {
            $paths = [];
            foreach ($request->file('images') as $image) {
                $paths[] = $image->store('radiology-results');
            }
            $resultData['images'] = $paths;
        }

        $resultData['reported_by'] = $request->user()->id;
        $resultData['reported_at'] = now();

        $radiologyRequest->results()->create($resultData);
        $radiologyRequest->update(['status' => 'completed', 'completed_at' => now()]);

        return $this->sendResponse($radiologyRequest->fresh()->load('results'), 'Radiology result uploaded successfully');
    }
}
