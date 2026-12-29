<?php

namespace App\Http\Controllers\Api;

use App\Models\Admission;
use App\Models\Bed;
use App\Models\HmoClaim;
use App\Models\Invoice;
use App\Models\Patient;
use App\Models\Visit;
use App\Support\BillingClearance;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AdmissionController extends BaseController
{
    public function index(Request $request)
    {
        $query = Admission::with('patient', 'bed.ward', 'room', 'admittingDoctor');

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('ward_id')) {
            $query->whereHas('bed', function ($q) use ($request) {
                $q->where('ward_id', $request->ward_id);
            });
        }

        if ($request->has('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }

        if ($request->has('date_from')) {
            $query->whereDate('admitted_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('admitted_at', '<=', $request->date_to);
        }

        $admissions = $query->latest()->paginate(20);

        return $this->sendResponse($admissions, 'Admissions retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'visit_id' => 'nullable|exists:visits,id',
            'patient_id' => 'required|exists:patients,id',
            'bed_id' => 'required|exists:beds,id',
            'room_id' => 'nullable|exists:rooms,id',
            'diagnosis' => 'nullable|string',
            'provisional_diagnosis' => 'nullable|string',
            'reason' => 'nullable|string',
            'expected_discharge_date' => 'nullable|date',
            'billing_type' => 'nullable|in:cash,nhia,hmo,private,corporate,staff',
            'pa_code' => 'nullable|string|max:100',
            'payment_confirmed' => 'boolean',
        ]);

        $bed = Bed::find($request->bed_id);
        if (!$bed || $bed->status !== 'available') {
            return $this->sendError('Bed is not available', 409);
        }

        $patient = Patient::findOrFail($request->patient_id);
        $billingType = BillingClearance::resolveBillingType($patient, $request->input('billing_type'));
        $paCode = trim((string) $request->input('pa_code', ''));
        $clearance = 'unpaid';
        $paVerifiedAt = null;
        $payConfirmedAt = null;
        $payConfirmedBy = null;
        $invoiceId = null;

        if (in_array($billingType, ['private', 'corporate', 'staff'], true)) {
            $clearance = 'private_exempt';
            $payConfirmedAt = now();
            $payConfirmedBy = $request->user()->id;
        } elseif (in_array($billingType, ['nhia', 'hmo'], true)) {
            if ($paCode === '') {
                $claim = HmoClaim::where('patient_id', $patient->id)
                    ->whereNotNull('pa_code')
                    ->where('pa_code', '!=', '')
                    ->where('status', '!=', 'rejected')
                    ->latest()
                    ->first();
                $paCode = $claim?->pa_code ?? '';
            }
            if ($paCode === '') {
                return $this->sendError('PA Code confirmation is required for this NHIA/HMO patient before admission.', 422);
            }
            $clearance = 'hmo_cleared';
            $paVerifiedAt = now();
            $payConfirmedAt = now();
            $payConfirmedBy = $request->user()->id;
        } else {
            // Cash patient: require payment_confirmed or an existing paid invoice
            $paidInvoice = Invoice::where('patient_id', $patient->id)
                ->where('payment_status', 'paid')
                ->latest()
                ->first();

            if (!$request->boolean('payment_confirmed', false) && !$paidInvoice) {
                return $this->sendError('Admission deposit / payment must be confirmed by Accounts/Cashier before admitting this Cash patient.', 422);
            }
            $clearance = 'paid';
            $invoiceId = $paidInvoice?->id;
            $payConfirmedAt = now();
            $payConfirmedBy = $request->user()->id;
        }

        $admission = DB::transaction(function () use ($request, $patient, $billingType, $clearance, $paCode, $paVerifiedAt, $payConfirmedAt, $payConfirmedBy, $invoiceId) {
            $bed = Bed::lockForUpdate()->find($request->bed_id);
            $bed->update(['status' => 'occupied']);

            $visitId = $request->visit_id;
            if (!$visitId) {
                $visit = Visit::create([
                    'patient_id' => $patient->id,
                    'branch_id' => $request->user()?->branch_id,
                    'visit_number' => 'VIS-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)),
                    'visit_type' => 'inpatient',
                    'status' => 'admitted',
                    'arrival_time' => now(),
                    'chief_complaint' => $request->reason,
                ]);
                $visitId = $visit->id;
            }

            return Admission::create([
                'visit_id' => $visitId,
                'patient_id' => $patient->id,
                'bed_id' => $bed->id,
                'room_id' => $request->room_id ?? $bed->room_id,
                'admitting_doctor_id' => $request->user()->id,
                'admitted_at' => now(),
                'expected_discharge_date' => $request->expected_discharge_date,
                'diagnosis' => $request->input('diagnosis', $request->input('provisional_diagnosis')),
                'reason' => $request->reason,
                'status' => 'admitted',
                'billing_type' => $billingType,
                'payment_clearance' => $clearance,
                'pa_code' => $paCode ?: null,
                'pa_code_verified_at' => $paVerifiedAt,
                'payment_confirmed_at' => $payConfirmedAt,
                'payment_confirmed_by' => $payConfirmedBy,
                'invoice_id' => $invoiceId,
            ]);
        });

        return $this->sendResponse($admission->load('patient', 'bed.ward', 'room', 'admittingDoctor'), 'Admission created successfully', 201);
    }

    public function confirmClearance(Request $request, $id)
    {
        $admission = Admission::find($id);
        if (!$admission) return $this->sendError('Admission not found', 404);

        $res = BillingClearance::confirm($admission, $request);
        if (!$res['ok']) return $this->sendError($res['message'], 422);

        return $this->sendResponse($admission->fresh()->load('patient', 'bed.ward', 'room', 'admittingDoctor'), 'Admission clearance confirmed');
    }

    public function show($id)
    {
        $admission = Admission::with(['patient', 'bed.ward', 'room', 'admittingDoctor', 'visit'])->find($id);

        if (!$admission) {
            return $this->sendError('Admission not found', 404);
        }

        return $this->sendResponse($admission, 'Admission retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $admission = Admission::find($id);

        if (!$admission) {
            return $this->sendError('Admission not found', 404);
        }

        $request->validate([
            'bed_id' => 'sometimes|exists:beds,id',
            'room_id' => 'sometimes|nullable|exists:rooms,id',
            'diagnosis' => 'sometimes|nullable|string',
            'reason' => 'sometimes|nullable|string',
            'expected_discharge_date' => 'sometimes|nullable|date',
            'treatment_summary' => 'sometimes|nullable|string',
        ]);

        $data = $request->only([
            'bed_id', 'room_id', 'diagnosis', 'reason',
            'expected_discharge_date', 'treatment_summary',
        ]);

        if ($request->has('bed_id') && $request->bed_id != $admission->bed_id) {
            $newBed = Bed::find($request->bed_id);
            if ($newBed->status !== 'available') {
                return $this->sendError('New bed is not available', 409);
            }

            DB::transaction(function () use ($admission, $data) {
                $oldBed = Bed::find($admission->bed_id);
                if ($oldBed) {
                    $oldBed->update(['status' => 'available']);
                }

                $newBed = Bed::find($data['bed_id']);
                $newBed->update(['status' => 'occupied']);

                $admission->update($data);
            });
        } else {
            $admission->update($data);
        }

        return $this->sendResponse($admission->fresh()->load('patient', 'bed.ward', 'room', 'admittingDoctor'), 'Admission updated successfully');
    }

    public function discharge(Request $request, $id)
    {
        $admission = Admission::with('patient')->find($id);

        if (!$admission) {
            return $this->sendError('Admission not found', 404);
        }

        if ($admission->status === 'discharged') {
            return $this->sendError('Patient already discharged', 400);
        }

        // Gate Discharge for Cash patients if they have unsettled invoices
        $billingType = BillingClearance::resolveBillingType($admission->patient, $admission->billing_type);
        if ($billingType === 'cash') {
            $unpaidCount = Invoice::where('patient_id', $admission->patient_id)
                ->whereIn('payment_status', ['pending', 'partial'])
                ->count();

            if ($unpaidCount > 0) {
                return $this->sendError('Patient has unsettled clinic invoices. Please settle all bills with Accounts before discharge.', 422);
            }
        } elseif (in_array($billingType, ['nhia', 'hmo'], true) && empty($admission->pa_code)) {
            $claim = HmoClaim::where('patient_id', $admission->patient_id)
                ->whereNotNull('pa_code')
                ->where('pa_code', '!=', '')
                ->where('status', '!=', 'rejected')
                ->latest()
                ->first();
            if (!$claim) {
                return $this->sendError('NHIA/HMO PA Code confirmation is required before discharge.', 422);
            }
        }

        $request->validate([
            'treatment_summary' => 'nullable|string',
            'discharge_summary' => 'nullable|string',
            'diagnosis' => 'nullable|string',
            'final_diagnosis' => 'nullable|string',
            'discharge_notes' => 'nullable|string',
            'follow_up_date' => 'nullable|date',
        ]);

        DB::transaction(function () use ($request, $admission) {
            $admission->update([
                'status' => 'discharged',
                'discharged_at' => now(),
                'diagnosis' => $request->input('diagnosis', $request->input('final_diagnosis', $admission->diagnosis)),
                'treatment_summary' => $request->input('treatment_summary', $request->input('discharge_summary')),
                'discharge_notes' => $request->discharge_notes,
                'follow_up_date' => $request->follow_up_date,
            ]);

            if ($admission->bed) {
                $admission->bed->update(['status' => 'available']);
            }
        });

        return $this->sendResponse($admission->fresh()->load('patient', 'bed.ward', 'room', 'admittingDoctor'), 'Patient discharged successfully');
    }

    public function availableBeds(Request $request)
    {
        $query = Bed::where('status', 'available')->with('ward', 'room');

        if ($request->has('ward_id')) {
            $query->where('ward_id', $request->ward_id);
        }

        $beds = $query->get();

        return $this->sendResponse($beds, 'Available beds retrieved successfully');
    }
}
