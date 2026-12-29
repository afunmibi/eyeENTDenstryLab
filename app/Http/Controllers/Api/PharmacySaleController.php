<?php

namespace App\Http\Controllers\Api;

use App\Models\Drug;
use App\Models\DrugStock;
use App\Models\Patient;
use App\Models\PharmacySale;
use App\Models\PharmacySaleItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PharmacySaleController extends BaseController
{
    public function summary()
    {
        $today = now()->toDateString();

        return $this->sendResponse([
            'today_sales_count' => PharmacySale::where('status', 'completed')->whereDate('created_at', $today)->count(),
            'today_revenue' => (float) PharmacySale::where('status', 'completed')->whereDate('created_at', $today)->sum('total'),
            'total_sales_count' => PharmacySale::where('status', 'completed')->count(),
            'total_revenue' => (float) PharmacySale::where('status', 'completed')->sum('total'),
        ], 'POS sales summary retrieved successfully');
    }

    public function index(Request $request)
    {
        $query = PharmacySale::with(['patient:id,first_name,last_name,hospital_id', 'user:id,name', 'items']);

        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('receipt_number', 'like', "%{$s}%")
                  ->orWhere('customer_name', 'like', "%{$s}%")
                  ->orWhere('customer_phone', 'like', "%{$s}%");
            });
        }

        if ($request->filled('payment_method')) {
            $query->where('payment_method', $request->payment_method);
        }

        return $this->sendResponse($query->latest()->paginate(25), 'POS sales retrieved successfully');
    }

    public function show($id)
    {
        $sale = PharmacySale::with(['patient:id,first_name,last_name,hospital_id,phone', 'user:id,name', 'items'])->find($id);
        if (!$sale) return $this->sendError('Sale record not found', 404);

        return $this->sendResponse($sale, 'Sale retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'nullable|integer',
            'customer_name' => 'nullable|string|max:255',
            'customer_phone' => 'nullable|string|max:50',
            'discount' => 'nullable|numeric|min:0',
            'tax' => 'nullable|numeric|min:0',
            'amount_paid' => 'nullable|numeric|min:0',
            'payment_method' => 'required|in:cash,pos,bank_transfer,card,insurance',
            'notes' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.drug_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unit_price' => 'nullable|numeric|min:0',
        ]);

        $customerName = trim((string) ($validated['customer_name'] ?? ''));
        if (!empty($validated['patient_id'])) {
            $patient = Patient::find($validated['patient_id']);
            if (!$patient) return $this->sendError('Selected patient not found', 422);
            if ($customerName === '') {
                $customerName = trim($patient->first_name . ' ' . $patient->last_name);
            }
        }
        if ($customerName === '') {
            $customerName = 'Walk-in Customer';
        }

        $receiptNumber = 'POS-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));

        $sale = DB::transaction(function () use ($validated, $request, $customerName, $receiptNumber) {
            $subtotal = 0;
            $prepared = [];

            foreach ($validated['items'] as $row) {
                $drug = Drug::lockForUpdate()->find($row['drug_id']);
                if (!$drug) {
                    abort(422, "Drug ID {$row['drug_id']} not found.");
                }
                $qty = (int) $row['quantity'];
                if ((int) $drug->current_stock < $qty) {
                    abort(422, "Insufficient stock for {$drug->name}. Available: {$drug->current_stock}.");
                }
                $unitPrice = (isset($row['unit_price']) && $row['unit_price'] !== null && is_numeric($row['unit_price']))
                    ? (float) $row['unit_price']
                    : (float) $drug->selling_price;
                $lineSubtotal = round($qty * $unitPrice, 2);
                $subtotal += $lineSubtotal;
                $prepared[] = ['drug' => $drug, 'qty' => $qty, 'unit_price' => $unitPrice, 'subtotal' => $lineSubtotal];
            }

            $discount = round((float) ($validated['discount'] ?? 0), 2);
            $tax = round((float) ($validated['tax'] ?? 0), 2);
            $total = max(0, round($subtotal - $discount + $tax, 2));
            $amountPaid = (isset($validated['amount_paid']) && $validated['amount_paid'] !== null && is_numeric($validated['amount_paid']))
                ? (float) $validated['amount_paid']
                : $total;
            $changeAmount = max(0, round($amountPaid - $total, 2));

            $sale = PharmacySale::create([
                'patient_id' => $validated['patient_id'] ?? null,
                'user_id' => $request->user()->id,
                'receipt_number' => $receiptNumber,
                'customer_name' => $customerName,
                'customer_phone' => $validated['customer_phone'] ?? null,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'amount_paid' => $amountPaid,
                'change_amount' => $changeAmount,
                'payment_method' => $validated['payment_method'],
                'status' => 'completed',
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($prepared as $entry) {
                /** @var Drug $drug */
                $drug = $entry['drug'];
                $qty = $entry['qty'];

                PharmacySaleItem::create([
                    'sale_id' => $sale->id,
                    'drug_id' => $drug->id,
                    'drug_name' => $drug->name,
                    'quantity' => $qty,
                    'unit_price' => $entry['unit_price'],
                    'subtotal' => $entry['subtotal'],
                ]);

                $newStock = (int) $drug->current_stock - $qty;
                $drug->update(['current_stock' => $newStock]);

                DrugStock::create([
                    'drug_id' => $drug->id,
                    'user_id' => $request->user()->id,
                    'type' => 'out',
                    'quantity' => $qty,
                    'balance_after' => $newStock,
                    'reference' => $receiptNumber,
                    'reason' => "POS Sale ({$customerName})",
                ]);
            }

            return $sale;
        });

        return $this->sendResponse(
            $sale->fresh(['patient:id,first_name,last_name', 'user:id,name', 'items']),
            'Sale completed and stock updated',
            201
        );
    }
}
