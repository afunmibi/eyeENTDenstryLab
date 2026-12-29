<?php

namespace App\Http\Controllers\Api;

use App\Models\ServicePrice;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ServicePriceController extends BaseController
{
    public function index(Request $request)
    {
        $query = ServicePrice::query();

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('category', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category') && $request->category !== 'all') {
            $query->where('category', $request->category);
        }

        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        $items = $query->orderBy('category')->orderBy('name')->paginate(100);

        return $this->sendResponse($items, 'Service prices retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:50',
            'category' => 'nullable|string|max:100',
            'price' => 'required|numeric|min:0',
            'description' => 'nullable|string',
            'is_active' => 'boolean',
        ]);

        $item = ServicePrice::create([
            'name' => $request->name,
            'code' => $request->filled('code') ? $request->code : 'SRV-' . strtoupper(Str::random(5)),
            'category' => $request->filled('category') ? $request->category : 'consultation',
            'price' => $request->price,
            'description' => $request->description,
            'is_active' => $request->has('is_active') ? (bool) $request->is_active : true,
        ]);

        return $this->sendResponse($item, 'Service price created successfully', 201);
    }

    public function show($id)
    {
        $item = ServicePrice::find($id);
        if (!$item) {
            return $this->sendError('Service price not found', 404);
        }
        return $this->sendResponse($item, 'Service price retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $item = ServicePrice::find($id);
        if (!$item) {
            return $this->sendError('Service price not found', 404);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'code' => 'sometimes|nullable|string|max:50',
            'category' => 'sometimes|nullable|string|max:100',
            'price' => 'sometimes|numeric|min:0',
            'description' => 'sometimes|nullable|string',
            'is_active' => 'sometimes|boolean',
        ]);

        $item->update($request->only(['name', 'code', 'category', 'price', 'description', 'is_active']));

        return $this->sendResponse($item->fresh(), 'Service price updated successfully');
    }

    public function destroy($id)
    {
        $item = ServicePrice::find($id);
        if (!$item) {
            return $this->sendError('Service price not found', 404);
        }

        $item->delete();

        return $this->sendResponse(null, 'Service price deleted successfully');
    }
}
