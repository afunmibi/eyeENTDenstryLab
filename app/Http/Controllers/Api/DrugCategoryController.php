<?php

namespace App\Http\Controllers\Api;

use App\Models\DrugCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DrugCategoryController extends BaseController
{
    public function index()
    {
        $categories = DrugCategory::withCount('drugs')->orderBy('name')->get();
        return $this->sendResponse($categories, 'Drug categories retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ]);

        $baseSlug = Str::slug($validated['name']) ?: 'category';
        $slug = $baseSlug;
        $i = 2;
        while (DrugCategory::where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$i}";
            $i++;
        }

        $category = DrugCategory::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return $this->sendResponse($category, 'Drug category created successfully', 201);
    }

    public function update(Request $request, $id)
    {
        $category = DrugCategory::find($id);
        if (!$category) return $this->sendError('Category not found', 404);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ]);

        $category->update($validated);
        return $this->sendResponse($category->fresh(), 'Drug category updated successfully');
    }

    public function destroy($id)
    {
        $category = DrugCategory::find($id);
        if (!$category) return $this->sendError('Category not found', 404);

        $category->delete();
        return $this->sendResponse(null, 'Drug category deleted successfully');
    }
}
