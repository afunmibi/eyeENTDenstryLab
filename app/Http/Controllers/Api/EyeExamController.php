<?php

namespace App\Http\Controllers\Api;

use App\Models\EyeExam;
use Illuminate\Http\Request;

class EyeExamController extends BaseController
{
    public function index(Request $request)
    {
        $query = EyeExam::with('consultation.visit.patient');

        if ($request->has('consultation_id')) {
            $query->where('consultation_id', $request->consultation_id);
        }

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        $exams = $query->latest()->paginate(20);

        return $this->sendResponse($exams, 'Eye exams retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'visual_acuity_right' => 'nullable|string|max:50',
            'visual_acuity_left' => 'nullable|string|max:50',
            'refraction_right' => 'nullable|string|max:100',
            'refraction_left' => 'nullable|string|max:100',
            'intraocular_pressure_right' => 'nullable|numeric',
            'intraocular_pressure_left' => 'nullable|numeric',
            'slit_lamp_exam' => 'nullable|string',
            'fundus_exam' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['examined_by'] = $request->user()->id;
        $data['exam_date'] = now();

        $exam = EyeExam::create($data);

        return $this->sendResponse($exam->load('consultation.visit.patient'), 'Eye exam created successfully', 201);
    }

    public function show($id)
    {
        $exam = EyeExam::with('consultation.visit.patient', 'examiner')->find($id);

        if (!$exam) {
            return $this->sendError('Eye exam not found', 404);
        }

        return $this->sendResponse($exam, 'Eye exam retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $exam = EyeExam::find($id);

        if (!$exam) {
            return $this->sendError('Eye exam not found', 404);
        }

        $request->validate([
            'visual_acuity_right' => 'nullable|string|max:50',
            'visual_acuity_left' => 'nullable|string|max:50',
            'refraction_right' => 'nullable|string|max:100',
            'refraction_left' => 'nullable|string|max:100',
            'intraocular_pressure_right' => 'nullable|numeric',
            'intraocular_pressure_left' => 'nullable|numeric',
            'slit_lamp_exam' => 'nullable|string',
            'fundus_exam' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'treatment_plan' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $exam->update($request->all());

        return $this->sendResponse($exam->fresh()->load('consultation.visit.patient'), 'Eye exam updated successfully');
    }
}
