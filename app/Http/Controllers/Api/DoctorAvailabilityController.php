<?php

namespace App\Http\Controllers\Api;

use App\Models\DoctorAvailability;
use App\Models\User;
use Illuminate\Http\Request;

class DoctorAvailabilityController extends BaseController
{
    public function index(Request $request)
    {
        $query = DoctorAvailability::with('doctor:id,name,email');
        if ($request->filled('doctor_id')) {
            $query->where('doctor_id', $request->doctor_id);
        }
        return $this->sendResponse($query->orderBy('day_of_week')->orderBy('start_time')->get(), 'Doctor schedules retrieved');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'doctor_id' => 'nullable|integer',
            'day_of_week' => 'required|in:monday,tuesday,wednesday,thursday,friday,saturday,sunday',
            'start_time' => 'required|string|max:10',
            'end_time' => 'required|string|max:10',
            'slot_minutes' => 'nullable|integer|min:5|max:120',
            'is_available' => 'boolean',
        ]);

        $doctorId = $validated['doctor_id'] ?? $request->user()->id;
        if (!User::where('id', $doctorId)->exists()) {
            return $this->sendError('Doctor not found in this clinic', 422);
        }

        $slot = DoctorAvailability::create([
            'doctor_id' => $doctorId,
            'day_of_week' => $validated['day_of_week'],
            'start_time' => $validated['start_time'],
            'end_time' => $validated['end_time'],
            'slot_minutes' => $validated['slot_minutes'] ?? 30,
            'is_available' => $validated['is_available'] ?? true,
        ]);

        return $this->sendResponse($slot->fresh('doctor:id,name,email'), 'Doctor availability saved', 201);
    }

    public function destroy($id)
    {
        $slot = DoctorAvailability::find($id);
        if (!$slot) return $this->sendError('Schedule slot not found', 404);
        $slot->delete();
        return $this->sendResponse(null, 'Schedule slot deleted');
    }
}
