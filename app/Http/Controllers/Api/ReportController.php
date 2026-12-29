<?php

namespace App\Http\Controllers\Api;

use App\Models\Invoice;
use App\Models\Patient;
use App\Models\LabRequest;
use App\Models\Prescription;
use App\Models\Visit;
use App\Models\Department;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends BaseController
{
    public function revenueReport(Request $request)
    {
        $dateFrom = $request->date_from ?? now()->startOfMonth()->toDateString();
        $dateTo = $request->date_to ?? now()->toDateString();

        $invoices = Invoice::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])
            ->select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('COUNT(*) as total_invoices'),
                DB::raw('SUM(total) as total_amount'),
                DB::raw('SUM(CASE WHEN payment_status = "paid" THEN total ELSE 0 END) as paid_amount'),
                DB::raw('SUM(CASE WHEN payment_status = "pending" THEN total ELSE 0 END) as pending_amount')
            )
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $summary = [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'total_revenue' => $invoices->sum('paid_amount'),
            'total_invoiced' => $invoices->sum('total_amount'),
            'total_pending' => $invoices->sum('pending_amount'),
            'daily_breakdown' => $invoices,
        ];

        return $this->sendResponse($summary, 'Revenue report generated successfully');
    }

    public function patientReport(Request $request)
    {
        $dateFrom = $request->date_from ?? now()->startOfMonth()->toDateString();
        $dateTo = $request->date_to ?? now()->toDateString();

        $newPatients = Patient::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])->count();
        $totalVisits = Visit::whereBetween('arrival_time', [$dateFrom, $dateTo . ' 23:59:59'])->count();

        $visitsByDepartment = Visit::whereBetween('arrival_time', [$dateFrom, $dateTo . ' 23:59:59'])
            ->select('department_id', DB::raw('COUNT(*) as total'))
            ->whereNotNull('department_id')
            ->groupBy('department_id')
            ->get()
            ->map(function ($item) {
                $dept = Department::find($item->department_id);
                $item->department_name = $dept ? $dept->name : 'Unknown';
                return $item;
            });

        $report = [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'new_patients' => $newPatients,
            'total_visits' => $totalVisits,
            'visits_by_department' => $visitsByDepartment,
        ];

        return $this->sendResponse($report, 'Patient report generated successfully');
    }

    public function labReport(Request $request)
    {
        $dateFrom = $request->date_from ?? now()->startOfMonth()->toDateString();
        $dateTo = $request->date_to ?? now()->toDateString();

        $totalRequests = LabRequest::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])->count();

        $byStatus = LabRequest::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $report = [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'total_requests' => $totalRequests,
            'by_status' => $byStatus,
        ];

        return $this->sendResponse($report, 'Lab report generated successfully');
    }

    public function pharmacyReport(Request $request)
    {
        $dateFrom = $request->date_from ?? now()->startOfMonth()->toDateString();
        $dateTo = $request->date_to ?? now()->toDateString();

        $totalPrescriptions = Prescription::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])->count();

        $byStatus = Prescription::whereBetween('created_at', [$dateFrom, $dateTo . ' 23:59:59'])
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $report = [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'total_prescriptions' => $totalPrescriptions,
            'by_status' => $byStatus,
        ];

        return $this->sendResponse($report, 'Pharmacy report generated successfully');
    }

    public function departmentReport(Request $request)
    {
        $dateFrom = $request->date_from ?? now()->startOfMonth()->toDateString();
        $dateTo = $request->date_to ?? now()->toDateString();

        $query = Visit::whereBetween('arrival_time', [$dateFrom, $dateTo . ' 23:59:59'])
            ->select(
                'department_id',
                DB::raw('COUNT(*) as total_visits'),
                DB::raw('SUM(CASE WHEN status = "completed" THEN 1 ELSE 0 END) as completed'),
                DB::raw('SUM(CASE WHEN status = "cancelled" THEN 1 ELSE 0 END) as cancelled')
            )
            ->whereNotNull('department_id')
            ->groupBy('department_id');

        if ($request->has('department_id')) {
            $query->where('department_id', $request->department_id);
        }

        $stats = $query->get()->map(function ($item) {
            $dept = Department::find($item->department_id);
            $item->department_name = $dept ? $dept->name : 'Unknown';
            return $item;
        });

        $report = [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'department_stats' => $stats,
        ];

        return $this->sendResponse($report, 'Department report generated successfully');
    }
}
