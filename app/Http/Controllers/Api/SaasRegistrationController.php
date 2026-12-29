<?php

namespace App\Http\Controllers\Api;

use App\Models\Branch;
use App\Models\Department;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SaasRegistrationController extends BaseController
{
    public function register(Request $request)
    {
        if (!\App\Support\SubscriptionConfig::globalSettings()['allow_self_registration']) {
            return $this->sendError('Public clinic self-registration is currently disabled. Please contact platform support.', 403);
        }

        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'clinic_name' => 'required|string|max:255',
            'clinic_slug' => 'nullable|string|max:100|alpha_dash|unique:tenants,slug',
            'specialty' => 'required_without:specialties|nullable|in:' . $specialtyKeys,
            'specialties' => 'required_without:specialty|nullable|array|min:1',
            'specialties.*' => 'string|in:' . $specialtyKeys,
            'clinic_email' => 'nullable|email|max:255',
            'clinic_phone' => 'nullable|string|max:30',
            'clinic_address' => 'nullable|string|max:500',
            'plan' => 'nullable|in:free,starter,pro,enterprise',
            'admin_name' => 'required|string|max:255',
            'admin_email' => 'required|string|email|max:255|unique:users,email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $plan = 'standard';
        $limits = ['max_users' => 100, 'max_patients' => 100000];

        $baseSlug = $request->filled('clinic_slug')
            ? Str::slug($request->clinic_slug)
            : Str::slug($request->clinic_name);
        $slug = $baseSlug ?: 'clinic';
        $counter = 1;
        while (Tenant::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter++;
        }

        $adminRoleId = Role::where('slug', 'admin')->value('id') ?? 1;

        $normalizedSpecs = Tenant::normalizeSpecialties($request->input('specialties'), $request->input('specialty'));
        $primarySpecialty = $normalizedSpecs[0];

        $result = DB::transaction(function () use ($request, $plan, $limits, $slug, $adminRoleId, $normalizedSpecs, $primarySpecialty) {
            $tenant = Tenant::create([
                'name' => $request->clinic_name,
                'slug' => $slug,
                'specialty' => $primarySpecialty,
                'specialties' => $normalizedSpecs,
                'email' => $request->input('clinic_email', $request->admin_email),
                'phone' => $request->clinic_phone,
                'address' => $request->clinic_address,
                'plan' => $plan,
                'status' => 'trial',
                'trial_ends_at' => now()->addDays(\App\Support\SubscriptionConfig::trialDays()),
                'max_users' => $limits['max_users'],
                'max_patients' => $limits['max_patients'],
            ]);

            $branch = Branch::create([
                'tenant_id' => $tenant->id,
                'name' => 'Main Branch',
                'slug' => 'main-branch',
                'email' => $tenant->email,
                'phone' => $tenant->phone,
                'address' => $tenant->address,
                'is_active' => true,
            ]);

            $primaryDeptId = null;

            if ($normalizedSpecs === ['all']) {
                $defaultDepartments = [
                    ['name' => 'General Medicine', 'slug' => 'general-medicine'],
                    ['name' => 'Eye Clinic', 'slug' => 'eye-clinic'],
                    ['name' => 'ENT Clinic', 'slug' => 'ent-clinic'],
                    ['name' => 'Dental Clinic', 'slug' => 'dental-clinic'],
                    ['name' => 'Laboratory', 'slug' => 'laboratory'],
                    ['name' => 'Radiology', 'slug' => 'radiology'],
                    ['name' => 'Pharmacy', 'slug' => 'pharmacy'],
                    ['name' => 'Physiotherapy', 'slug' => 'physiotherapy'],
                    ['name' => 'Cardiology', 'slug' => 'cardiology'],
                    ['name' => 'Psychiatry', 'slug' => 'psychiatry'],
                    ['name' => 'Radiotherapy', 'slug' => 'radiotherapy'],
                ];

                foreach ($defaultDepartments as $dept) {
                    Department::create([
                        'tenant_id' => $tenant->id,
                        'name' => $dept['name'],
                        'slug' => $dept['slug'],
                        'is_active' => true,
                    ]);
                }
            } else {
                foreach ($normalizedSpecs as $specKey) {
                    $dept = config("specialties.items.{$specKey}.department");
                    if ($dept) {
                        $deptModel = Department::firstOrCreate(
                            ['tenant_id' => $tenant->id, 'slug' => $dept['slug']],
                            ['name' => $dept['name'], 'is_active' => true]
                        );
                        if ($primaryDeptId === null) {
                            $primaryDeptId = $deptModel->id;
                        }
                    }
                }
            }

            $user = User::create([
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'department_id' => $primaryDeptId,
                'role_id' => $adminRoleId,
                'name' => $request->admin_name,
                'email' => $request->admin_email,
                'password' => Hash::make($request->password),
                'specialty' => count($normalizedSpecs) === 1 ? $primarySpecialty : 'all',
                'is_active' => true,
                'is_super_admin' => false,
            ]);

            $token = $user->createToken('auth_token')->plainTextToken;
            $user->load('role', 'branch', 'department', 'tenant')->appendSpecialtyMeta();

            return [
                'tenant' => $tenant,
                'user' => $user,
                'home_path' => $user->homePath(),
                'token' => $token,
            ];
        });

        return $this->sendResponse($result, 'Clinic registered successfully', 201);
    }
}
