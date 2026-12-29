<?php

namespace App\Http\Controllers\Api;

use App\Models\PhysiotherapyExam;
use Illuminate\Http\Request;

class PhysiotherapyExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = PhysiotherapyExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'Physiotherapy exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'assessment' => 'nullable|string',
            'range_of_motion' => 'nullable|string',
            'muscle_strength' => 'nullable|string',
            'pain_assessment' => 'nullable|string',
            'functional_limitations' => 'nullable|string',
            'treatment_goals' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = PhysiotherapyExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'Physiotherapy exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = PhysiotherapyExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('Physiotherapy exam not found', 404);
        }

        return $this->sendResponse($exam, 'Physiotherapy exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = PhysiotherapyExam::find($id);

        if (!$exam) {
            return $this->sendError('Physiotherapy exam not found', 404);
        }

        $request->validate([
            'assessment' => 'nullable|string',
            'range_of_motion' => 'nullable|string',
            'muscle_strength' => 'nullable|string',
            'pain_assessment' => 'nullable|string',
            'functional_limitations' => 'nullable|string',
            'treatment_goals' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'Physiotherapy exam updated successfully');
    }
}
