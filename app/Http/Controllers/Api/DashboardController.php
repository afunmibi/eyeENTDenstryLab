<?php

namespace App\Http\Controllers\Api;

use App\Models\Patient;
use App\Models\Visit;
use App\Models\LabRequest;
use App\Models\Prescription;
use App\Models\Invoice;
use App\Models\Appointment;
use App\Models\Drug;
use App\Models\DepartmentQueue;
use Illuminate\Http\Request;

class DashboardController extends BaseController
{
    public function overview()
    {
        $today = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $data = [
            'total_patients' => Patient::count(),
            'patients_today' => Patient::whereDate('created_at', $today)->count(),
            'visits_today' => Visit::whereBetween('arrival_time', [$today, $todayEnd])->count(),
            'active_visits' => Visit::whereNotIn('status', ['completed', 'cancelled'])->count(),
            'pending_lab_requests' => LabRequest::where('status', 'pending')->count(),
            'pending_prescriptions' => Prescription::where('status', 'pending')->count(),
            'appointments_today' => Appointment::whereDate('appointment_date', $today)->count(),
            'revenue_today' => Invoice::whereDate('created_at', $today)->where('payment_status', 'paid')->sum('total'),
            'total_revenue' => Invoice::where('payment_status', 'paid')->sum('total'),
            'pending_invoices' => Invoice::whereIn('payment_status', ['pending', 'partial'])->count(),
            'low_stock_drugs' => Drug::whereColumn('current_stock', '<=', 'minimum_stock')->count(),
            'queued_patients' => DepartmentQueue::where('status', 'waiting')->count(),
        ];

        return $this->sendResponse($data, 'Dashboard overview retrieved successfully');
    }

    public function doctorDashboard(Request $request)
    {
        $doctorId = $request->user()->id;
        $today = now()->startOfDay();

        $data = [
            'today_appointments' => Appointment::where('doctor_id', $doctorId)
                ->whereDate('appointment_date', $today)->count(),
            'pending_consultations' => Visit::where('status', 'in_treatment')
                ->where('department_id', $request->user()->department_id)->count(),
            'recent_patients' => Visit::with('patient')
                ->whereHas('consultation', function ($q) use ($doctorId) {
                    $q->where('doctor_id', $doctorId);
                })->latest()->take(10)->get(),
        ];

        return $this->sendResponse($data, 'Doctor dashboard retrieved successfully');
    }

    public function labDashboard()
    {
        $data = [
            'pending_requests' => LabRequest::where('status', 'pending')->count(),
            'in_progress' => LabRequest::where('status', 'processing')->count(),
            'completed_today' => LabRequest::whereDate('completed_at', today())->count(),
            'recent_requests' => LabRequest::with('visit.patient', 'labTest')
                ->latest()->take(10)->get(),
        ];

        return $this->sendResponse($data, 'Lab dashboard retrieved successfully');
    }

    public function pharmacyDashboard()
    {
        $data = [
            'pending_prescriptions' => Prescription::where('status', 'pending')->count(),
            'low_stock_drugs' => Drug::whereColumn('current_stock', '<=', 'minimum_stock')->count(),
            'recent_prescriptions' => Prescription::with('patient')
                ->latest()->take(10)->get(),
        ];

        return $this->sendResponse($data, 'Pharmacy dashboard retrieved successfully');
    }
}
