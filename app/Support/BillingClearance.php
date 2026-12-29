<?php

namespace App\Support;

use App\Models\Admission;
use App\Models\HmoClaim;
use App\Models\Invoice;
use App\Models\LabRequest;
use App\Models\Patient;
use App\Models\PatientHmoEnrollment;
use App\Models\Prescription;
use App\Models\RadiologyRequest;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class BillingClearance
{
    public static function resolveBillingType(?Patient $patient, ?string $override = null): string
    {
        $allowed = ['cash', 'nhia', 'hmo', 'private', 'corporate', 'staff'];
        if ($override && in_array(strtolower($override), $allowed, true)) {
            return strtolower($override);
        }

        if ($patient) {
            $pt = strtolower((string) ($patient->patient_type ?? ''));
            if (in_array($pt, ['nhia', 'hmo', 'private', 'corporate', 'staff'], true)) {
                return $pt;
            }

            $enr = PatientHmoEnrollment::with('provider')
                ->where('patient_id', $patient->id)
                ->where('status', 'active')
                ->latest()
                ->first();

            if ($enr) {
                return $enr->provider?->scheme_type === 'nhia' ? 'nhia' : 'hmo';
            }
        }

        return 'cash';
    }

    /**
     * Check whether Lab / Radiology / Pharmacy is allowed to proceed with this order.
     *
     * Rules:
     * 1. Cash patients MUST have confirmed payment (paid invoice or confirmed receipt).
     * 2. NHIA / HMO patients are exempt from upfront cash ONLY when a PA Code is confirmed.
     * 3. Private / Corporate / Staff patients are exempt from upfront cash gating.
     */
    public static function check(Model $order): array
    {
        $patient = $order->patient ?? ($order->patient_id ? Patient::find($order->patient_id) : null);
        $billingType = self::resolveBillingType($patient, $order->billing_type && $order->billing_type !== 'cash' ? $order->billing_type : null);

        // Already explicitly cleared
        if (in_array($order->payment_clearance, ['paid', 'private_exempt', 'corporate_exempt'], true)) {
            return ['allowed' => true, 'reason' => null, 'clearance' => $order->payment_clearance, 'billing_type' => $billingType];
        }

        if ($order->payment_clearance === 'hmo_cleared' && !empty($order->pa_code) && $order->pa_code_verified_at) {
            return ['allowed' => true, 'reason' => null, 'clearance' => 'hmo_cleared', 'billing_type' => $billingType];
        }

        // Private / Corporate / Staff are exempt from upfront cash gate
        if (in_array($billingType, ['private', 'corporate', 'staff'], true)) {
            $order->update([
                'billing_type' => $billingType,
                'payment_clearance' => 'private_exempt',
            ]);
            return ['allowed' => true, 'reason' => null, 'clearance' => 'private_exempt', 'billing_type' => $billingType];
        }

        // NHIA / HMO: require confirmed PA Code!
        if (in_array($billingType, ['nhia', 'hmo'], true)) {
            if (!empty($order->pa_code) && $order->pa_code_verified_at) {
                $order->update(['billing_type' => $billingType, 'payment_clearance' => 'hmo_cleared']);
                return ['allowed' => true, 'reason' => null, 'clearance' => 'hmo_cleared', 'billing_type' => $billingType];
            }

            // Auto-match a valid verified PA code on a recent non-rejected HMO claim for this patient
            if ($patient) {
                $claim = HmoClaim::where('patient_id', $patient->id)
                    ->whereNotNull('pa_code')
                    ->where('pa_code', '!=', '')
                    ->where('status', '!=', 'rejected')
                    ->latest()
                    ->first();

                if ($claim) {
                    $order->update([
                        'billing_type' => $billingType,
                        'payment_clearance' => 'hmo_cleared',
                        'pa_code' => $claim->pa_code,
                        'pa_code_verified_at' => now(),
                    ]);
                    return ['allowed' => true, 'reason' => null, 'clearance' => 'hmo_cleared', 'billing_type' => $billingType];
                }
            }

            return [
                'allowed' => false,
                'reason' => 'PA Code confirmation is required for this NHIA/HMO patient before proceeding. Please verify and enter the PA Code first.',
                'clearance' => 'unpaid',
                'billing_type' => $billingType,
            ];
        }

        // Cash patient: check linked paid invoice or visit paid invoice
        $paidInvoice = null;
        if ($order->invoice_id) {
            $paidInvoice = Invoice::where('id', $order->invoice_id)->where('payment_status', 'paid')->first();
        }
        if (!$paidInvoice && !empty($order->visit_id)) {
            $paidInvoice = Invoice::where('visit_id', $order->visit_id)->where('payment_status', 'paid')->latest()->first();
        }

        if ($paidInvoice) {
            $order->update([
                'billing_type' => 'cash',
                'payment_clearance' => 'paid',
                'invoice_id' => $paidInvoice->id,
                'payment_confirmed_at' => now(),
            ]);
            return ['allowed' => true, 'reason' => null, 'clearance' => 'paid', 'billing_type' => 'cash'];
        }

        return [
            'allowed' => false,
            'reason' => 'Payment must be confirmed by Accounts/Cashier before proceeding. Confirm payment or verify NHIA/HMO PA Code first.',
            'clearance' => 'unpaid',
            'billing_type' => 'cash',
        ];
    }

    /**
     * Confirm payment, verify NHIA/HMO PA Code, or mark Private/Corporate exempt on an order.
     */
    public static function confirm(Model $order, Request $request): array
    {
        $validated = $request->validate([
            'billing_type' => 'required|in:cash,nhia,hmo,private,corporate,staff',
            'pa_code' => 'nullable|string|max:100',
            'invoice_id' => 'nullable|integer',
        ]);

        $type = $validated['billing_type'];
        $paCode = trim((string) ($validated['pa_code'] ?? ''));

        if (in_array($type, ['nhia', 'hmo'], true) && $paCode === '') {
            return ['ok' => false, 'message' => 'A valid PA Code is required to clear an NHIA/HMO order.'];
        }

        $updates = [
            'billing_type' => $type,
            'payment_confirmed_by' => $request->user()?->id,
            'payment_confirmed_at' => now(),
        ];

        if (!empty($validated['invoice_id'])) {
            $updates['invoice_id'] = $validated['invoice_id'];
        }

        if ($type === 'cash') {
            $updates['payment_clearance'] = 'paid';
        } elseif (in_array($type, ['nhia', 'hmo'], true)) {
            $updates['payment_clearance'] = 'hmo_cleared';
            $updates['pa_code'] = $paCode;
            $updates['pa_code_verified_at'] = now();
        } else {
            $updates['payment_clearance'] = 'private_exempt';
        }

        $order->update($updates);

        return ['ok' => true, 'order' => $order->fresh()];
    }

    /**
     * Automatically clear pending Lab, Radiology, and Pharmacy orders when an invoice is fully paid.
     */
    public static function clearOrdersForPaidInvoice(Invoice $invoice, ?int $userId = null): void
    {
        if ($invoice->payment_status !== 'paid') {
            return;
        }

        $payload = [
            'billing_type' => 'cash',
            'payment_clearance' => 'paid',
            'invoice_id' => $invoice->id,
            'payment_confirmed_at' => now(),
            'payment_confirmed_by' => $userId,
        ];

        foreach ([LabRequest::class, RadiologyRequest::class, Prescription::class, Admission::class] as $modelClass) {
            $query = $modelClass::where('payment_clearance', 'unpaid');
            if ($invoice->visit_id) {
                $query->where(function ($q) use ($invoice) {
                    $q->where('visit_id', $invoice->visit_id)
                      ->orWhere('patient_id', $invoice->patient_id);
                });
            } else {
                $query->where('patient_id', $invoice->patient_id);
            }
            $query->update($payload);
        }
    }
}
