<?php

namespace App\Http\Controllers\Api;

use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use App\Models\Visit;
use App\Support\BillingClearance;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BillingController extends BaseController
{
    public function index(Request $request)
    {
        $query = Invoice::with('patient', 'visit')->withSum('payments as paid_amount', 'amount');

        if ($request->has('status') || $request->has('payment_status')) {
            $query->where('payment_status', $request->input('payment_status', $request->input('status')));
        }

        if ($request->has('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $invoices = $query->latest()->paginate(20);

        return $this->sendResponse($invoices, 'Invoices retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'patient_id' => 'required|exists:patients,id',
            'visit_id' => 'nullable|exists:visits,id',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required_without:items.*.item_name|string|max:255',
            'items.*.item_name' => 'required_without:items.*.description|string|max:255',
            'items.*.item_type' => 'nullable|string|max:50',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'tax' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        $invoice = DB::transaction(function () use ($request) {
            $subtotal = 0;
            $items = [];

            foreach ($request->items as $itemData) {
                $lineTotal = $itemData['quantity'] * $itemData['unit_price'];
                $subtotal += $lineTotal;
                $items[] = new InvoiceItem([
                    'item_type' => $itemData['item_type'] ?? 'consultation',
                    'item_name' => $itemData['item_name'] ?? $itemData['description'],
                    'quantity' => $itemData['quantity'],
                    'unit_price' => $itemData['unit_price'],
                    'total' => $lineTotal,
                ]);
            }

            $discount = $request->discount ?? 0;
            $tax = $request->tax ?? 0;
            $total = max(0, $subtotal - $discount + $tax);

            $visitId = $request->visit_id;
            if (!$visitId) {
                $existingVisit = Visit::where('patient_id', $request->patient_id)->latest()->first();
                if ($existingVisit) {
                    $visitId = $existingVisit->id;
                } else {
                    $walkIn = Visit::create([
                        'branch_id' => $request->user()->branch_id,
                        'visit_number' => 'VIS-' . strtoupper(uniqid()),
                        'patient_id' => $request->patient_id,
                        'user_id' => $request->user()->id,
                        'visit_type' => 'outpatient',
                        'status' => 'registered',
                        'arrival_time' => now(),
                    ]);
                    $visitId = $walkIn->id;
                }
            }

            $invoice = Invoice::create([
                'invoice_number' => Invoice::generateInvoiceNumber(),
                'branch_id' => $request->user()->branch_id,
                'patient_id' => $request->patient_id,
                'visit_id' => $visitId,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'payment_status' => 'pending',
                'notes' => $request->notes,
            ]);

            $invoice->invoiceItems()->saveMany($items);

            return $invoice;
        });

        return $this->sendResponse($invoice->load('items', 'patient'), 'Invoice created successfully', 201);
    }

    public function show($id)
    {
        $invoice = Invoice::with(['items', 'patient', 'visit', 'payments'])
            ->withSum('payments as paid_amount', 'amount')
            ->find($id);

        if (!$invoice) {
            return $this->sendError('Invoice not found', 404);
        }

        return $this->sendResponse($invoice, 'Invoice retrieved successfully');
    }

    public function addItem(Request $request, $id)
    {
        $invoice = Invoice::find($id);

        if (!$invoice) {
            return $this->sendError('Invoice not found', 404);
        }

        $request->validate([
            'description' => 'required_without:item_name|string|max:255',
            'item_name' => 'required_without:description|string|max:255',
            'item_type' => 'nullable|string|max:50',
            'quantity' => 'required|integer|min:1',
            'unit_price' => 'required|numeric|min:0',
        ]);

        $lineTotal = $request->quantity * $request->unit_price;

        $invoice->invoiceItems()->create([
            'item_type' => $request->input('item_type', 'consultation'),
            'item_name' => $request->input('item_name', $request->input('description')),
            'quantity' => $request->quantity,
            'unit_price' => $request->unit_price,
            'total' => $lineTotal,
        ]);

        $invoice->recalculateTotals();

        return $this->sendResponse($invoice->fresh()->load('items'), 'Invoice item added successfully', 201);
    }

    public function recordPayment(Request $request, $id)
    {
        $invoice = Invoice::find($id);

        if (!$invoice) {
            return $this->sendError('Invoice not found', 404);
        }

        $request->validate([
            'amount' => 'required|numeric|min:0',
            'payment_method' => 'required|in:cash,card,pos,transfer,mobile_money,bank_transfer,insurance,other',
            'reference_number' => 'nullable|string|max:255',
            'reference' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
        ]);

        $payment = DB::transaction(function () use ($request, $invoice) {
            $payment = Payment::create([
                'invoice_id' => $invoice->id,
                'patient_id' => $invoice->patient_id,
                'amount' => $request->amount,
                'payment_method' => $request->payment_method,
                'reference' => $request->input('reference', $request->input('reference_number')),
                'notes' => $request->notes,
            ]);

            $totalPaid = $invoice->payments()->sum('amount');
            $newStatus = $totalPaid >= $invoice->total ? 'paid' : 'partial';
            $invoice->update([
                'payment_status' => $newStatus,
                'payment_method' => $request->payment_method,
                'paid_at' => $newStatus === 'paid' ? now() : $invoice->paid_at,
            ]);

            if ($newStatus === 'paid') {
                BillingClearance::clearOrdersForPaidInvoice($invoice->fresh(), $request->user()?->id);
            }

            return $payment;
        });

        return $this->sendResponse($payment, 'Payment recorded successfully', 201);
    }

    public function transactions(Request $request)
    {
        $query = Payment::with(['invoice:id,invoice_number,patient_id,total,payment_status', 'invoice.patient:id,hospital_id,first_name,last_name']);
        if ($request->filled('payment_method')) {
            $query->where('payment_method', $request->payment_method);
        }
        return $this->sendResponse($query->latest()->paginate(30), 'Payment transactions retrieved successfully');
    }

    public function getInvoiceReport(Request $request)
    {
        $query = Invoice::query();

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $report = [
            'total_invoices' => (clone $query)->count(),
            'total_amount' => (clone $query)->sum('total'),
            'total_paid' => (clone $query)->where('payment_status', 'paid')->sum('total'),
            'total_pending' => (clone $query)->where('payment_status', 'pending')->sum('total'),
            'total_partial' => (clone $query)->where('payment_status', 'partial')->sum('total'),
            'invoices' => (clone $query)->with('patient')->latest()->get(),
        ];

        return $this->sendResponse($report, 'Invoice report generated successfully');
    }
}
