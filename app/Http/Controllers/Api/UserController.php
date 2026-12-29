<?php

namespace App\Http\Controllers\Api;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class UserController extends BaseController
{
    public function index(Request $request)
    {
        $query = User::with('role', 'department', 'branch');

        if ($request->has('role')) {
            $query->whereHas('role', function ($q) use ($request) {
                $q->where('name', $request->role)
                  ->orWhere('slug', $request->role);
            });
        }

        if ($request->has('role_id')) {
            $query->where('role_id', $request->role_id);
        }

        if ($request->has('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $users = $query->latest()->paginate(20);

        return $this->sendResponse($users, 'Users retrieved successfully');
    }

    public function store(Request $request)
    {
        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'username' => 'nullable|string|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'phone' => 'nullable|string|max:20',
            'role_id' => 'required_without:role|exists:roles,id',
            'role' => 'required_without:role_id|string',
            'department_id' => 'nullable|exists:departments,id',
            'specialization' => 'nullable|string|max:255',
            'specialty' => 'nullable|in:' . $specialtyKeys,
            'is_active' => 'boolean',
        ]);

        $data = $request->except(['role', 'password_confirmation']);
        $data['password'] = Hash::make($request->password);

        $tenantSpecialty = $request->user()?->tenant?->specialty;
        if ($tenantSpecialty && $tenantSpecialty !== 'all') {
            $data['specialty'] = $tenantSpecialty;
        }

        if (empty($data['role_id']) && $request->filled('role')) {
            $role = Role::where('name', $request->role)->orWhere('slug', $request->role)->first();
            if (!$role) {
                return $this->sendError('Invalid role', 422);
            }
            $data['role_id'] = $role->id;
        }

        $user = User::create($data);

        return $this->sendResponse($user->load('role', 'department'), 'User created successfully', 201);
    }

    public function show($id)
    {
        $user = User::with('role', 'department', 'branch')->find($id);

        if (!$user) {
            return $this->sendError('User not found', 404);
        }

        return $this->sendResponse($user, 'User retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $user = User::find($id);

        if (!$user) {
            return $this->sendError('User not found', 404);
        }

        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|string|email|max:255|unique:users,email,' . $user->id,
            'username' => 'sometimes|nullable|string|max:255|unique:users,username,' . $user->id,
            'password' => 'sometimes|string|min:8|confirmed',
            'phone' => 'nullable|string|max:20',
            'role_id' => 'sometimes|exists:roles,id',
            'role' => 'sometimes|string',
            'department_id' => 'nullable|exists:departments,id',
            'specialization' => 'nullable|string|max:255',
            'specialty' => 'nullable|in:' . $specialtyKeys,
            'is_active' => 'boolean',
        ]);

        $data = $request->except(['role', 'password_confirmation']);
        if ($request->has('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $tenantSpecialty = $request->user()?->tenant?->specialty;
        if ($tenantSpecialty && $tenantSpecialty !== 'all') {
            $data['specialty'] = $tenantSpecialty;
        }

        if ($request->filled('role') && !$request->filled('role_id')) {
            $role = Role::where('name', $request->role)->orWhere('slug', $request->role)->first();
            if ($role) {
                $data['role_id'] = $role->id;
            }
        }

        $user->update($data);

        return $this->sendResponse($user->fresh()->load('role', 'department'), 'User updated successfully');
    }

    public function destroy($id)
    {
        $user = User::find($id);

        if (!$user) {
            return $this->sendError('User not found', 404);
        }

        if ($user->id === request()->user()->id) {
            return $this->sendError('Cannot delete your own account', 403);
        }

        $user->update(['is_active' => false]);

        return $this->sendResponse(null, 'User deactivated successfully');
    }
}
