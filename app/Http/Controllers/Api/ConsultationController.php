<?php

namespace App\Http\Controllers\Api;

use App\Models\Consultation;
use App\Models\Visit;
use Illuminate\Http\Request;

class ConsultationController extends BaseController
{
    public function index(Request $request)
    {
        $query = Consultation::query();

        if ($request->has('doctor_id')) {
            $query->where('doctor_id', $request->doctor_id);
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

        $consultations = $query->with('visit.patient', 'doctor')->latest()->paginate(20);

        return $this->sendResponse($consultations, 'Consultations retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'visit_id' => 'required|exists:visits,id',
            'chief_complaint' => 'required|string',
            'history_of_presenting_illness' => 'nullable|string',
            'past_medical_history' => 'nullable|string',
            'drug_history' => 'nullable|string',
            'family_history' => 'nullable|string',
            'social_history' => 'nullable|string',
            'review_of_systems' => 'nullable|string',
            'physical_examination' => 'nullable|string',
            'assessment' => 'nullable|string',
            'plan' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['doctor_id'] = $request->user()->id;
        $data['consultation_date'] = now();

        $consultation = Consultation::create($data);

        $visit = Visit::find($request->visit_id);
        $visit->update(['status' => 'in_consultation']);

        return $this->sendResponse($consultation, 'Consultation created successfully', 201);
    }

    public function show($id)
    {
        $consultation = Consultation::with([
            'visit.patient',
            'doctor',
            'diagnoses',
            'prescriptions.items',
            'specializedExams',
        ])->find($id);

        if (!$consultation) {
            return $this->sendError('Consultation not found', 404);
        }

        return $this->sendResponse($consultation, 'Consultation retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $consultation = Consultation::find($id);

        if (!$consultation) {
            return $this->sendError('Consultation not found', 404);
        }

        $request->validate([
            'chief_complaint' => 'sometimes|string',
            'history_of_presenting_illness' => 'nullable|string',
            'past_medical_history' => 'nullable|string',
            'drug_history' => 'nullable|string',
            'family_history' => 'nullable|string',
            'social_history' => 'nullable|string',
            'review_of_systems' => 'nullable|string',
            'physical_examination' => 'nullable|string',
            'assessment' => 'nullable|string',
            'plan' => 'nullable|string',
        ]);

        $consultation->update($request->all());

        return $this->sendResponse($consultation->fresh()->load('visit.patient', 'doctor'), 'Consultation updated successfully');
    }
}
