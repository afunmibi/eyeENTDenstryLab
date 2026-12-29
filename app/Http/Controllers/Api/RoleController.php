<?php

namespace App\Http\Controllers\Api;

use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RoleController extends BaseController
{
    public function index()
    {
        $roles = Role::withCount('users')->get();

        return $this->sendResponse($roles, 'Roles retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255|unique:roles,name',
            'slug' => 'nullable|string|max:255|unique:roles,slug',
            'description' => 'nullable|string',
        ]);

        $role = Role::create([
            'name' => $request->name,
            'slug' => $request->slug ?? Str::slug($request->name),
            'description' => $request->description,
        ]);

        return $this->sendResponse($role, 'Role created successfully', 201);
    }

    public function show($id)
    {
        $role = Role::withCount('users')->find($id);

        if (!$role) {
            return $this->sendError('Role not found', 404);
        }

        return $this->sendResponse($role, 'Role retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $role = Role::find($id);

        if (!$role) {
            return $this->sendError('Role not found', 404);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255|unique:roles,name,' . $role->id,
            'slug' => 'sometimes|string|max:255|unique:roles,slug,' . $role->id,
            'description' => 'nullable|string',
        ]);

        $data = $request->only(['name', 'slug', 'description']);
        if ($request->has('name') && !$request->has('slug')) {
            $data['slug'] = Str::slug($request->name);
        }

        $role->update($data);

        return $this->sendResponse($role->fresh(), 'Role updated successfully');
    }

    public function destroy($id)
    {
        $role = Role::find($id);

        if (!$role) {
            return $this->sendError('Role not found', 404);
        }

        $role->delete();

        return $this->sendResponse(null, 'Role deleted successfully');
    }
}
