<?php

namespace App\Http\Controllers\Api;

use App\Models\PharmacySupplier;
use Illuminate\Http\Request;

class PharmacySupplierController extends BaseController
{
    public function index(Request $request)
    {
        $query = PharmacySupplier::withCount('purchases');
        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('name', 'like', "%{$s}%")
                  ->orWhere('contact_person', 'like', "%{$s}%")
                  ->orWhere('phone', 'like', "%{$s}%")
                  ->orWhere('email', 'like', "%{$s}%");
            });
        }
        return $this->sendResponse($query->orderBy('name')->get(), 'Suppliers retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
            'notes' => 'nullable|string|max:1000',
            'is_active' => 'boolean',
        ]);

        $supplier = PharmacySupplier::create($validated);
        return $this->sendResponse($supplier, 'Supplier created successfully', 201);
    }

    public function update(Request $request, $id)
    {
        $supplier = PharmacySupplier::find($id);
        if (!$supplier) return $this->sendError('Supplier not found', 404);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
            'notes' => 'nullable|string|max:1000',
            'is_active' => 'boolean',
        ]);

        $supplier->update($validated);
        return $this->sendResponse($supplier->fresh(), 'Supplier updated successfully');
    }

    public function destroy($id)
    {
        $supplier = PharmacySupplier::find($id);
        if (!$supplier) return $this->sendError('Supplier not found', 404);

        $supplier->delete();
        return $this->sendResponse(null, 'Supplier deleted successfully');
    }
}
