<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\TransientToken;

class AuthController extends BaseController
{
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required_without:username|string',
            'username' => 'required_without:email|string',
            'password' => 'required|string',
        ]);

        $field = $request->email ? 'email' : 'username';
        $user = User::withoutGlobalScope('tenant')
            ->where($field, $request->input($field))
            ->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return $this->sendError('Invalid credentials', 401);
        }

        if ($user->is_active === false) {
            return $this->sendError('Your account has been deactivated.', 403);
        }

        $user->load('role', 'branch', 'department', 'tenant');

        if (!$user->is_super_admin && $user->tenant && $user->tenant->isSuspended()) {
            return $this->sendError('Your clinic account has been suspended. Please contact support.', 403);
        }

        $user->appendSpecialtyMeta();
        $token = $user->createToken('auth_token')->plainTextToken;

        return $this->sendResponse([
            'user' => $user,
            'tenant' => $user->tenant,
            'home_path' => $user->homePath(),
            'token' => $token,
        ], 'Login successful');
    }

    public function register(Request $request)
    {
        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8',
            'role_id' => 'required|exists:roles,id',
            'specialty' => 'nullable|in:' . $specialtyKeys,
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role_id' => $request->role_id,
            'specialty' => $request->specialty,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;
        $user->load('role', 'branch', 'department', 'tenant')->appendSpecialtyMeta();

        return $this->sendResponse([
            'user' => $user,
            'home_path' => $user->homePath(),
            'token' => $token,
        ], 'Registration successful', 201);
    }

    public function logout(Request $request)
    {
        $token = $request->user()->currentAccessToken();
        if ($token && !($token instanceof TransientToken)) {
            $token->delete();
        } else {
            $request->user()->tokens()->delete();
        }
        if (Auth::guard('web')->check()) {
            Auth::guard('web')->logout();
        }
        return $this->sendResponse(null, 'Logged out successfully');
    }

    public function user(Request $request)
    {
        return $this->sendResponse(
            $request->user()->load('role', 'branch', 'department', 'tenant')->appendSpecialtyMeta(),
            'User retrieved successfully'
        );
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|string|email|max:255|unique:users,email,' . $user->id,
            'password' => 'sometimes|string|min:8',
            'phone' => 'sometimes|string|max:20',
            'address' => 'sometimes|string',
        ]);

        if ($request->has('name')) $user->name = $request->name;
        if ($request->has('email')) $user->email = $request->email;
        if ($request->has('phone')) $user->phone = $request->phone;
        if ($request->has('address')) $user->address = $request->address;
        if ($request->has('password')) $user->password = Hash::make($request->password);

        $user->save();

        return $this->sendResponse(
            $user->fresh()->load('role', 'branch', 'department', 'tenant')->appendSpecialtyMeta(),
            'Profile updated successfully'
        );
    }
}
