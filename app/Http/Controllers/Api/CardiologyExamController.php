<?php

namespace App\Http\Controllers\Api;

use App\Models\CardiologyExam;
use Illuminate\Http\Request;

class CardiologyExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = CardiologyExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'Cardiology exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'blood_pressure' => 'nullable|string|max:50',
            'heart_rate' => 'nullable|integer',
            'ecg_findings' => 'nullable|string',
            'echocardiogram' => 'nullable|string',
            'stress_test' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = CardiologyExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'Cardiology exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = CardiologyExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('Cardiology exam not found', 404);
        }

        return $this->sendResponse($exam, 'Cardiology exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = CardiologyExam::find($id);

        if (!$exam) {
            return $this->sendError('Cardiology exam not found', 404);
        }

        $request->validate([
            'blood_pressure' => 'nullable|string|max:50',
            'heart_rate' => 'nullable|integer',
            'ecg_findings' => 'nullable|string',
            'echocardiogram' => 'nullable|string',
            'stress_test' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'Cardiology exam updated successfully');
    }
}
