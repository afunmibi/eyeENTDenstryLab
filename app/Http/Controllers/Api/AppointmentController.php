<?php

namespace App\Http\Controllers\Api;

use App\Models\Appointment;
use Illuminate\Http\Request;

class AppointmentController extends BaseController
{
    public function index(Request $request)
    {
        $query = Appointment::with('patient', 'doctor', 'department');

        if ($request->has('doctor_id')) {
            $query->where('doctor_id', $request->doctor_id);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        if ($request->has('date')) {
            $query->whereDate('appointment_date', $request->date);
        }

        if ($request->has('date_from')) {
            $query->whereDate('appointment_date', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('appointment_date', '<=', $request->date_to);
        }

        $appointments = $query->orderBy('appointment_date')->orderBy('start_time')->paginate(20);

        return $this->sendResponse($appointments, 'Appointments retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'patient_id' => 'required|exists:patients,id',
            'doctor_id' => 'required|exists:users,id',
            'department_id' => 'nullable|exists:departments,id',
            'visit_id' => 'nullable|exists:visits,id',
            'appointment_date' => 'required|date',
            'start_time' => 'required_without:appointment_time|date_format:H:i',
            'appointment_time' => 'required_without:start_time|date_format:H:i',
            'end_time' => 'nullable|date_format:H:i',
            'type' => 'nullable|in:consultation,regular,follow_up,emergency,checkup,procedure,review',
            'reason' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $startTime = $request->input('start_time', $request->input('appointment_time'));
        $endTime = $request->input('end_time') ?? date('H:i', strtotime($startTime . ' +30 minutes'));

        $data = [
            'appointment_number' => 'APT-' . strtoupper(uniqid()),
            'patient_id' => $request->patient_id,
            'doctor_id' => $request->doctor_id,
            'department_id' => $request->department_id,
            'visit_id' => $request->visit_id,
            'appointment_date' => $request->appointment_date,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'type' => $request->input('type', 'consultation'),
            'reason' => $request->reason,
            'notes' => $request->notes,
            'status' => 'scheduled',
        ];

        $appointment = Appointment::create($data);

        return $this->sendResponse($appointment->load('patient', 'doctor', 'department'), 'Appointment created successfully', 201);
    }

    public function show($id)
    {
        $appointment = Appointment::with('patient', 'doctor', 'department')->find($id);

        if (!$appointment) {
            return $this->sendError('Appointment not found', 404);
        }

        return $this->sendResponse($appointment, 'Appointment retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $appointment = Appointment::find($id);

        if (!$appointment) {
            return $this->sendError('Appointment not found', 404);
        }

        $request->validate([
            'doctor_id' => 'sometimes|exists:users,id',
            'department_id' => 'sometimes|nullable|exists:departments,id',
            'appointment_date' => 'sometimes|date',
            'start_time' => 'sometimes|date_format:H:i',
            'appointment_time' => 'sometimes|date_format:H:i',
            'end_time' => 'sometimes|date_format:H:i',
            'type' => 'sometimes|in:consultation,regular,follow_up,emergency,checkup,procedure,review',
            'status' => 'sometimes|in:scheduled,confirmed,checked_in,completed,missed,cancelled,no_show',
            'reason' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $data = $request->only([
            'doctor_id', 'department_id', 'appointment_date',
            'start_time', 'end_time', 'type', 'status', 'reason', 'notes',
        ]);
        if ($request->has('appointment_time') && !$request->has('start_time')) {
            $data['start_time'] = $request->appointment_time;
        }

        $appointment->update($data);

        return $this->sendResponse($appointment->fresh()->load('patient', 'doctor', 'department'), 'Appointment updated successfully');
    }

    public function destroy($id)
    {
        $appointment = Appointment::find($id);

        if (!$appointment) {
            return $this->sendError('Appointment not found', 404);
        }

        $appointment->delete();

        return $this->sendResponse(null, 'Appointment deleted successfully');
    }

    public function getByDoctor(Request $request, $doctorId)
    {
        $query = Appointment::with('patient', 'department')
            ->where('doctor_id', $doctorId);

        if ($request->has('date')) {
            $query->whereDate('appointment_date', $request->date);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        $appointments = $query->orderBy('appointment_date')->orderBy('start_time')->get();

        return $this->sendResponse($appointments, 'Doctor appointments retrieved successfully');
    }

    public function getByDate(Request $request, $date)
    {
        $query = Appointment::with('patient', 'doctor', 'department')
            ->whereDate('appointment_date', $date);

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        $appointments = $query->orderBy('start_time')->get();

        return $this->sendResponse($appointments, 'Date appointments retrieved successfully');
    }
}
