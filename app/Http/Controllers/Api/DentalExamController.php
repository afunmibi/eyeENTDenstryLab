<?php

namespace App\Http\Controllers\Api;

use App\Models\DentalExam;
use Illuminate\Http\Request;

class DentalExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = DentalExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'Dental exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'oral_examination' => 'nullable|string',
            'periodontal_exam' => 'nullable|string',
            'teeth_condition' => 'nullable|string',
            'xray_findings' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = DentalExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'Dental exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = DentalExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('Dental exam not found', 404);
        }

        return $this->sendResponse($exam, 'Dental exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = DentalExam::find($id);

        if (!$exam) {
            return $this->sendError('Dental exam not found', 404);
        }

        $request->validate([
            'oral_examination' => 'nullable|string',
            'periodontal_exam' => 'nullable|string',
            'teeth_condition' => 'nullable|string',
            'xray_findings' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'Dental exam updated successfully');
    }
}
