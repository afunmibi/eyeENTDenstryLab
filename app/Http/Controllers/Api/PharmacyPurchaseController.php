<?php

namespace App\Http\Controllers\Api;

use App\Models\Drug;
use App\Models\DrugStock;
use App\Models\PharmacyPurchase;
use App\Models\PharmacyPurchaseItem;
use App\Models\PharmacySupplier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PharmacyPurchaseController extends BaseController
{
    public function index(Request $request)
    {
        $query = PharmacyPurchase::with(['supplier:id,name', 'user:id,name', 'items.drug:id,name,code']);

        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('invoice_number', 'like', "%{$s}%")
                  ->orWhereHas('supplier', fn ($sq) => $sq->where('name', 'like', "%{$s}%"));
            });
        }

        return $this->sendResponse($query->latest()->paginate(25), 'Purchase orders retrieved successfully');
    }

    public function show($id)
    {
        $purchase = PharmacyPurchase::with(['supplier', 'user:id,name', 'items.drug:id,name,code,unit'])->find($id);
        if (!$purchase) return $this->sendError('Purchase order not found', 404);

        return $this->sendResponse($purchase, 'Purchase order retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'supplier_id' => 'nullable|integer',
            'invoice_number' => 'nullable|string|max:100',
            'purchase_date' => 'required|date',
            'discount' => 'nullable|numeric|min:0',
            'tax' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.drug_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unit_cost' => 'required|numeric|min:0',
            'items.*.batch_number' => 'nullable|string|max:100',
            'items.*.expiry_date' => 'nullable|date',
        ]);

        if (!empty($validated['supplier_id']) && !PharmacySupplier::where('id', $validated['supplier_id'])->exists()) {
            return $this->sendError('Selected supplier not found', 422);
        }

        $invoiceNumber = trim((string) ($validated['invoice_number'] ?? ''))
            ?: ('PO-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)));

        $purchase = DB::transaction(function () use ($validated, $request, $invoiceNumber) {
            $subtotal = 0;
            $prepared = [];

            foreach ($validated['items'] as $row) {
                $drug = Drug::lockForUpdate()->find($row['drug_id']);
                if (!$drug) {
                    abort(422, "Drug ID {$row['drug_id']} not found in this clinic.");
                }
                $lineSubtotal = round($row['quantity'] * (float) $row['unit_cost'], 2);
                $subtotal += $lineSubtotal;
                $prepared[] = ['drug' => $drug, 'row' => $row, 'subtotal' => $lineSubtotal];
            }

            $discount = round((float) ($validated['discount'] ?? 0), 2);
            $tax = round((float) ($validated['tax'] ?? 0), 2);
            $total = max(0, round($subtotal - $discount + $tax, 2));

            $purchase = PharmacyPurchase::create([
                'supplier_id' => $validated['supplier_id'] ?? null,
                'user_id' => $request->user()->id,
                'invoice_number' => $invoiceNumber,
                'purchase_date' => $validated['purchase_date'],
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'status' => 'received',
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($prepared as $entry) {
                /** @var Drug $drug */
                $drug = $entry['drug'];
                $row = $entry['row'];

                PharmacyPurchaseItem::create([
                    'purchase_id' => $purchase->id,
                    'drug_id' => $drug->id,
                    'quantity' => (int) $row['quantity'],
                    'unit_cost' => (float) $row['unit_cost'],
                    'subtotal' => $entry['subtotal'],
                    'batch_number' => $row['batch_number'] ?? null,
                    'expiry_date' => $row['expiry_date'] ?? null,
                ]);

                $newStock = (int) $drug->current_stock + (int) $row['quantity'];
                $drugUpdates = [
                    'current_stock' => $newStock,
                    'cost_price' => (float) $row['unit_cost'],
                ];
                if (!empty($row['batch_number'])) {
                    $drugUpdates['batch_number'] = $row['batch_number'];
                }
                if (!empty($row['expiry_date'])) {
                    $drugUpdates['expiry_date'] = $row['expiry_date'];
                }
                $drug->update($drugUpdates);

                DrugStock::create([
                    'drug_id' => $drug->id,
                    'user_id' => $request->user()->id,
                    'type' => 'in',
                    'quantity' => (int) $row['quantity'],
                    'balance_after' => $newStock,
                    'reference' => $invoiceNumber,
                    'reason' => 'Supplier purchase order received',
                ]);
            }

            return $purchase;
        });

        return $this->sendResponse(
            $purchase->fresh(['supplier', 'user:id,name', 'items.drug:id,name,code,current_stock']),
            'Purchase order recorded and stock updated',
            201
        );
    }
}
