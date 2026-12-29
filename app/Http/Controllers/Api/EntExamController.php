<?php

namespace App\Http\Controllers\Api;

use App\Models\EntExam;
use Illuminate\Http\Request;

class EntExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = EntExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'ENT exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'ear_exam' => 'nullable|string',
            'nose_exam' => 'nullable|string',
            'throat_exam' => 'nullable|string',
            'hearing_test' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = EntExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'ENT exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = EntExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('ENT exam not found', 404);
        }

        return $this->sendResponse($exam, 'ENT exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = EntExam::find($id);

        if (!$exam) {
            return $this->sendError('ENT exam not found', 404);
        }

        $request->validate([
            'ear_exam' => 'nullable|string',
            'nose_exam' => 'nullable|string',
            'throat_exam' => 'nullable|string',
            'hearing_test' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'ENT exam updated successfully');
    }
}
