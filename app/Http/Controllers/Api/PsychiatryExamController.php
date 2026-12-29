<?php

namespace App\Http\Controllers\Api;

use App\Models\PsychiatryExam;
use Illuminate\Http\Request;

class PsychiatryExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = PsychiatryExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'Psychiatry exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'mental_state_exam' => 'nullable|string',
            'mood' => 'nullable|string|max:255',
            'affect' => 'nullable|string|max:255',
            'thought_content' => 'nullable|string',
            'perception' => 'nullable|string',
            'cognition' => 'nullable|string',
            'insight' => 'nullable|string',
            'risk_assessment' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = PsychiatryExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'Psychiatry exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = PsychiatryExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('Psychiatry exam not found', 404);
        }

        return $this->sendResponse($exam, 'Psychiatry exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = PsychiatryExam::find($id);

        if (!$exam) {
            return $this->sendError('Psychiatry exam not found', 404);
        }

        $request->validate([
            'mental_state_exam' => 'nullable|string',
            'mood' => 'nullable|string|max:255',
            'affect' => 'nullable|string|max:255',
            'thought_content' => 'nullable|string',
            'perception' => 'nullable|string',
            'cognition' => 'nullable|string',
            'insight' => 'nullable|string',
            'risk_assessment' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'Psychiatry exam updated successfully');
    }
}
