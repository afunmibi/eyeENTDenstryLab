<?php

namespace App\Http\Controllers\Api;

use App\Models\Patient;
use Illuminate\Http\Request;

class PatientController extends BaseController
{
    public function index(Request $request)
    {
        $query = Patient::query();

        if ($request->has('branch_id')) {
            $query->where('branch_id', $request->branch_id);
        }

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                  ->orWhere('last_name', 'like', "%{$search}%")
                  ->orWhere('hospital_id', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $perPage = min(200, max(1, (int) $request->input('per_page', $request->input('limit', 20))));
        $patients = $query->latest()->paginate($perPage);

        return $this->sendResponse($patients, 'Patients retrieved successfully');
    }

    public function store(Request $request)
    {
        // Support both {first_name, last_name, date_of_birth} and legacy {name, dob} payloads
        if (!$request->filled('first_name') && $request->filled('name')) {
            $parts = preg_split('/\s+/', trim((string) $request->input('name')), 2);
            $request->merge([
                'first_name' => $parts[0] ?? '',
                'last_name' => $parts[1] ?? $parts[0] ?? '',
            ]);
        }
        if (!$request->filled('date_of_birth') && $request->filled('dob')) {
            $request->merge(['date_of_birth' => $request->input('dob')]);
        }

        $request->validate([
            'first_name' => 'required|string|max:255',
            'last_name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'email' => 'nullable|string|email|max:255',
            'gender' => 'required|in:male,female,other',
            'date_of_birth' => 'required|date',
            'address' => 'nullable|string',
            'blood_group' => 'nullable|string|max:5',
            'genotype' => 'nullable|string|max:10',
            'allergies' => 'nullable|string',
            'medical_history' => 'nullable|string',
            'patient_type' => 'nullable|in:cash,nhia,hmo,private,corporate,staff',
        ]);

        $lastId = Patient::max('id') ?? 0;
        $hospitalId = 'HMS-' . str_pad($lastId + 1, 5, '0', STR_PAD_LEFT);

        $data = $request->all();
        $data['hospital_id'] = $hospitalId;

        $patient = Patient::create($data);

        return $this->sendResponse($patient, 'Patient created successfully', 201);
    }

    public function show($id)
    {
        $patient = Patient::with(['visits', 'appointments'])->find($id);

        if (!$patient) {
            return $this->sendError('Patient not found', 404);
        }

        return $this->sendResponse($patient, 'Patient retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $patient = Patient::find($id);

        if (!$patient) {
            return $this->sendError('Patient not found', 404);
        }

        $request->validate([
            'first_name' => 'sometimes|string|max:255',
            'last_name' => 'sometimes|string|max:255',
            'phone' => 'sometimes|string|max:20',
            'email' => 'nullable|string|email|max:255',
            'gender' => 'sometimes|in:male,female,other',
            'date_of_birth' => 'sometimes|date',
            'address' => 'nullable|string',
            'blood_group' => 'nullable|string|max:5',
            'allergies' => 'nullable|string',
            'medical_history' => 'nullable|string',
        ]);

        $patient->update($request->all());

        return $this->sendResponse($patient, 'Patient updated successfully');
    }

    public function destroy($id)
    {
        $patient = Patient::find($id);

        if (!$patient) {
            return $this->sendError('Patient not found', 404);
        }

        $patient->delete();

        return $this->sendResponse(null, 'Patient deleted successfully');
    }

    public function search(Request $request)
    {
        $request->validate(['q' => 'required|string|min:2']);

        $q = $request->q;
        $patients = Patient::where('first_name', 'like', "%{$q}%")
            ->orWhere('last_name', 'like', "%{$q}%")
            ->orWhere('hospital_id', 'like', "%{$q}%")
            ->orWhere('phone', 'like', "%{$q}%")
            ->limit(20)
            ->get();

        return $this->sendResponse($patients, 'Search results');
    }
}
