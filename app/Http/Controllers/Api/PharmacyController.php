<?php

namespace App\Http\Controllers\Api;

use App\Models\Drug;
use App\Models\DrugStock;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PharmacyController extends BaseController
{
    public function index(Request $request)
    {
        $query = Drug::with('drugCategory');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('generic_name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($request->filled('drug_category_id')) {
            $query->where('drug_category_id', $request->drug_category_id);
        }

        if ($request->boolean('low_stock')) {
            $query->whereColumn('current_stock', '<=', 'minimum_stock');
        }

        if ($request->boolean('out_of_stock')) {
            $query->where('current_stock', '<=', 0);
        }

        $drugs = $query->orderBy('name')->paginate(50);
        return $this->sendResponse($drugs, 'Drugs retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->merge([
            'minimum_stock' => $request->input('minimum_stock', $request->input('min_stock', 10)),
            'cost_price' => $request->input('cost_price', 0),
            'code' => $request->filled('code') ? $request->code : 'DRG-' . strtoupper(Str::random(6)),
        ]);

        $request->validate([
            'name' => 'required|string|max:255',
            'generic_name' => 'nullable|string|max:255',
            'code' => 'required|string|max:50|unique:drugs,code',
            'drug_category_id' => 'nullable|exists:drug_categories,id',
            'form' => 'nullable|string|max:100',
            'strength' => 'nullable|string|max:100',
            'unit' => 'nullable|string|max:50',
            'cost_price' => 'required|numeric|min:0',
            'selling_price' => 'required|numeric|min:0',
            'current_stock' => 'required|integer|min:0',
            'minimum_stock' => 'required|integer|min:0',
            'requires_prescription' => 'boolean',
            'description' => 'nullable|string',
        ]);

        $drug = DB::transaction(function () use ($request) {
            $drug = Drug::create($request->only([
                'name', 'generic_name', 'code', 'drug_category_id', 'form', 'strength',
                'unit', 'cost_price', 'selling_price', 'current_stock', 'minimum_stock',
                'requires_prescription', 'description',
            ]));

            if ($drug->current_stock > 0) {
                DrugStock::create([
                    'drug_id' => $drug->id,
                    'user_id' => $request->user()->id,
                    'type' => 'in',
                    'quantity' => $drug->current_stock,
                    'balance_after' => $drug->current_stock,
                    'reference' => 'OPENING',
                    'reason' => 'Initial opening stock',
                ]);
            }

            return $drug;
        });

        return $this->sendResponse($drug, 'Drug created successfully', 201);
    }

    public function show($id)
    {
        $drug = Drug::with('drugCategory', 'drugStocks')->find($id);
        if (!$drug) {
            return $this->sendError('Drug not found', 404);
        }
        return $this->sendResponse($drug, 'Drug retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $drug = Drug::findOrFail($id);
        if ($request->has('min_stock') && !$request->has('minimum_stock')) {
            $request->merge(['minimum_stock' => $request->min_stock]);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'generic_name' => 'nullable|string|max:255',
            'code' => 'sometimes|string|max:50|unique:drugs,code,' . $id,
            'drug_category_id' => 'nullable|exists:drug_categories,id',
            'form' => 'nullable|string|max:100',
            'strength' => 'nullable|string|max:100',
            'unit' => 'nullable|string|max:50',
            'cost_price' => 'sometimes|numeric|min:0',
            'selling_price' => 'sometimes|numeric|min:0',
            'current_stock' => 'sometimes|integer|min:0',
            'minimum_stock' => 'sometimes|integer|min:0',
            'description' => 'nullable|string',
        ]);

        $drug->update($request->only([
            'name', 'generic_name', 'code', 'drug_category_id', 'form', 'strength',
            'unit', 'cost_price', 'selling_price', 'current_stock', 'minimum_stock',
            'requires_prescription', 'description',
        ]));

        return $this->sendResponse($drug->fresh(), 'Drug updated successfully');
    }

    public function destroy($id)
    {
        $drug = Drug::findOrFail($id);
        $drug->delete();
        return $this->sendResponse(null, 'Drug deleted successfully');
    }

    public function lowStock()
    {
        $drugs = Drug::with('drugCategory')
            ->whereColumn('current_stock', '<=', 'minimum_stock')
            ->orderBy('current_stock')
            ->get();
        return $this->sendResponse($drugs, 'Low stock drugs retrieved successfully');
    }

    public function stockSummary()
    {
        $summary = [
            'total_items' => Drug::count(),
            'total_units' => (int) Drug::sum('current_stock'),
            'low_stock_count' => Drug::whereColumn('current_stock', '<=', 'minimum_stock')
                ->where('current_stock', '>', 0)
                ->count(),
            'out_of_stock_count' => Drug::where('current_stock', '<=', 0)->count(),
            'stock_cost_value' => (float) Drug::selectRaw('COALESCE(SUM(current_stock * cost_price), 0) as v')->value('v'),
            'stock_retail_value' => (float) Drug::selectRaw('COALESCE(SUM(current_stock * selling_price), 0) as v')->value('v'),
            'recent_movements' => DrugStock::with(['drug:id,name,code,unit', 'user:id,name'])
                ->latest()
                ->take(20)
                ->get(),
        ];

        return $this->sendResponse($summary, 'Stock summary retrieved successfully');
    }

    public function allMovements(Request $request)
    {
        $query = DrugStock::with(['drug:id,name,code,unit', 'user:id,name']);

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('drug_id')) {
            $query->where('drug_id', $request->drug_id);
        }

        $movements = $query->latest()->paginate(30);
        return $this->sendResponse($movements, 'Stock movements retrieved successfully');
    }

    public function stockMovement(Request $request, $id)
    {
        $drug = Drug::findOrFail($id);

        // Normalize legacy add/remove aliases
        $typeMap = ['add' => 'in', 'remove' => 'out'];
        $rawType = $request->input('type');
        if (isset($typeMap[$rawType])) {
            $request->merge(['type' => $typeMap[$rawType]]);
        }

        $request->validate([
            'type' => 'required|in:in,out,adjustment',
            'quantity' => 'required|integer|min:0',
            'reference' => 'nullable|string|max:100',
            'reason' => 'nullable|string|max:500',
        ]);

        if ($request->type !== 'adjustment' && $request->quantity < 1) {
            return $this->sendError('Quantity must be at least 1 for stock in/out.', 422);
        }

        if ($request->type === 'out' && $request->quantity > $drug->current_stock) {
            return $this->sendError('Insufficient stock. Available: ' . $drug->current_stock, 422);
        }

        $updatedDrug = DB::transaction(function () use ($request, $drug) {
            $newBalance = match ($request->type) {
                'in' => $drug->current_stock + $request->quantity,
                'out' => max(0, $drug->current_stock - $request->quantity),
                'adjustment' => max(0, (int) $request->quantity),
            };

            DrugStock::create([
                'drug_id' => $drug->id,
                'user_id' => $request->user()->id,
                'type' => $request->type,
                'quantity' => $request->quantity,
                'balance_after' => $newBalance,
                'reference' => $request->reference,
                'reason' => $request->reason,
            ]);

            $drug->update(['current_stock' => $newBalance]);
            return $drug->fresh();
        });

        return $this->sendResponse($updatedDrug, 'Stock movement recorded successfully');
    }

    public function stockMovements($id)
    {
        Drug::findOrFail($id);
        $movements = DrugStock::where('drug_id', $id)->with('user:id,name')->latest()->paginate(20);
        return $this->sendResponse($movements, 'Stock movements retrieved successfully');
    }
}
