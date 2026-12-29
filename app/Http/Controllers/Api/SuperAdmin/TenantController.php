<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Api\BaseController;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Invoice;
use App\Models\Patient;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Visit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class TenantController extends BaseController
{
    private function cleanCustomPrices(?array $input): ?array
    {
        if (!is_array($input)) {
            return null;
        }
        $clean = [];
        foreach (['monthly', 'quarterly', 'biannual', 'annual'] as $key) {
            if (isset($input[$key]) && $input[$key] !== '' && $input[$key] !== null && is_numeric($input[$key])) {
                $clean[$key] = (float) $input[$key];
            }
        }
        return empty($clean) ? null : $clean;
    }

    public function overview()
    {
        $planBreakdown = Tenant::select('plan', DB::raw('count(*) as count'))
            ->groupBy('plan')
            ->pluck('count', 'plan');

        $data = [
            'total_tenants' => Tenant::count(),
            'active_tenants' => Tenant::where('status', 'active')->count(),
            'trial_tenants' => Tenant::where('status', 'trial')->count(),
            'suspended_tenants' => Tenant::where('status', 'suspended')->count(),
            'total_users' => User::withoutGlobalScope('tenant')->where('is_super_admin', false)->count(),
            'total_patients' => Patient::withoutGlobalScope('tenant')->count(),
            'total_visits' => Visit::withoutGlobalScope('tenant')->count(),
            'total_revenue' => (float) Invoice::withoutGlobalScope('tenant')->where('payment_status', 'paid')->sum('total'),
            'plan_breakdown' => $planBreakdown,
            'recent_tenants' => Tenant::withCount(['users', 'patients', 'visits'])
                ->latest()
                ->take(5)
                ->get(),
        ];

        return $this->sendResponse($data, 'Platform overview retrieved successfully');
    }

    public function index(Request $request)
    {
        $query = Tenant::withCount(['users', 'patients', 'visits', 'invoices']);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('slug', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('plan')) {
            $query->where('plan', $request->plan);
        }

        if ($request->filled('specialty')) {
            $query->where('specialty', $request->specialty);
        }

        $tenants = $query->latest()->paginate(20);

        return $this->sendResponse($tenants, 'Tenants retrieved successfully');
    }

    public function store(Request $request)
    {
        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:100|alpha_dash|unique:tenants,slug',
            'specialty' => 'nullable|in:' . $specialtyKeys,
            'specialties' => 'nullable|array|min:1',
            'specialties.*' => 'string|in:' . $specialtyKeys,
            'email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:30',
            'address' => 'nullable|string|max:500',
            'plan' => 'nullable|in:free,starter,pro,enterprise',
            'status' => 'nullable|in:trial,active,suspended',
            'max_users' => 'nullable|integer|min:1',
            'max_patients' => 'nullable|integer|min:1',
            'custom_prices' => 'nullable|array',
            'custom_prices.monthly' => 'nullable|numeric|min:0',
            'custom_prices.quarterly' => 'nullable|numeric|min:0',
            'custom_prices.biannual' => 'nullable|numeric|min:0',
            'custom_prices.annual' => 'nullable|numeric|min:0',
            'admin_name' => 'nullable|string|max:255',
            'admin_email' => 'nullable|email|max:255|unique:users,email',
            'admin_password' => 'nullable|string|min:8',
        ]);

        $normalizedSpecs = Tenant::normalizeSpecialties($request->input('specialties'), $request->input('specialty', 'all'));
        $specialty = $normalizedSpecs[0];
        $plan = $request->input('plan', 'starter');
        $limits = Tenant::PLAN_LIMITS[$plan] ?? Tenant::PLAN_LIMITS['starter'];
        $baseSlug = $request->filled('slug') ? Str::slug($request->slug) : Str::slug($request->name);
        $slug = $baseSlug ?: 'clinic';
        $i = 1;
        while (Tenant::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $i++;
        }

        $tenant = DB::transaction(function () use ($request, $normalizedSpecs, $specialty, $plan, $limits, $slug) {
            $tenant = Tenant::create([
                'name' => $request->name,
                'slug' => $slug,
                'specialty' => $specialty,
                'specialties' => $normalizedSpecs,
                'email' => $request->email,
                'phone' => $request->phone,
                'address' => $request->address,
                'plan' => $plan,
                'status' => $request->input('status', 'active'),
                'trial_ends_at' => $request->input('status') === 'trial' ? now()->addDays(14) : null,
                'custom_prices' => $this->cleanCustomPrices($request->input('custom_prices')),
                'max_users' => $request->input('max_users', $limits['max_users']),
                'max_patients' => $request->input('max_patients', $limits['max_patients']),
            ]);

            $branch = Branch::create([
                'tenant_id' => $tenant->id,
                'name' => 'Main Branch',
                'slug' => 'main-branch',
                'email' => $tenant->email,
                'phone' => $tenant->phone,
                'is_active' => true,
            ]);

            $primaryDeptId = null;
            if ($normalizedSpecs === ['all']) {
                foreach (['General Medicine', 'Eye Clinic', 'ENT Clinic', 'Dental Clinic', 'Laboratory', 'Pharmacy'] as $deptName) {
                    Department::firstOrCreate(
                        ['tenant_id' => $tenant->id, 'slug' => Str::slug($deptName)],
                        ['name' => $deptName, 'is_active' => true]
                    );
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

            if ($request->filled('admin_email') && $request->filled('admin_password')) {
                $adminRoleId = Role::where('slug', 'admin')->value('id') ?? 1;
                User::create([
                    'tenant_id' => $tenant->id,
                    'branch_id' => $branch->id,
                    'department_id' => $primaryDeptId,
                    'role_id' => $adminRoleId,
                    'name' => $request->input('admin_name', $tenant->name . ' Admin'),
                    'email' => $request->admin_email,
                    'password' => Hash::make($request->admin_password),
                    'specialty' => count($normalizedSpecs) === 1 ? $specialty : 'all',
                    'is_active' => true,
                    'is_super_admin' => false,
                ]);
            }

            return $tenant;
        });

        return $this->sendResponse($tenant->loadCount(['users', 'patients', 'visits', 'invoices']), 'Tenant created successfully', 201);
    }

    public function show($id)
    {
        $tenant = Tenant::withCount(['users', 'patients', 'visits', 'invoices'])
            ->with(['users' => function ($q) {
                $q->with('role')->latest()->take(20);
            }])
            ->find($id);

        if (!$tenant) {
            return $this->sendError('Tenant not found', 404);
        }

        return $this->sendResponse($tenant, 'Tenant retrieved successfully');
    }

    public function update(Request $request, $id)
    {
        $tenant = Tenant::find($id);

        if (!$tenant) {
            return $this->sendError('Tenant not found', 404);
        }

        $specialtyKeys = implode(',', array_keys(config('specialties.items')));

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'specialty' => 'sometimes|in:' . $specialtyKeys,
            'specialties' => 'sometimes|array|min:1',
            'specialties.*' => 'string|in:' . $specialtyKeys,
            'email' => 'sometimes|nullable|email|max:255',
            'phone' => 'sometimes|nullable|string|max:30',
            'address' => 'sometimes|nullable|string|max:500',
            'plan' => 'sometimes|in:free,starter,pro,enterprise',
            'status' => 'sometimes|in:trial,active,suspended',
            'max_users' => 'sometimes|integer|min:1',
            'max_patients' => 'sometimes|integer|min:1',
            'trial_ends_at' => 'sometimes|nullable|date',
            'custom_prices' => 'sometimes|nullable|array',
            'custom_prices.monthly' => 'nullable|numeric|min:0',
            'custom_prices.quarterly' => 'nullable|numeric|min:0',
            'custom_prices.biannual' => 'nullable|numeric|min:0',
            'custom_prices.annual' => 'nullable|numeric|min:0',
        ]);

        $data = $request->only([
            'name', 'specialty', 'email', 'phone', 'address', 'plan',
            'status', 'max_users', 'max_patients', 'trial_ends_at',
        ]);

        if ($request->has('specialties') || $request->has('specialty')) {
            $normalizedSpecs = Tenant::normalizeSpecialties($request->input('specialties'), $request->input('specialty', $tenant->specialty));
            $data['specialties'] = $normalizedSpecs;
            $data['specialty'] = $normalizedSpecs[0];

            $deptsToEnsure = $normalizedSpecs === ['all']
                ? array_values(array_filter(array_column(config('specialties.items'), 'department')))
                : array_values(array_filter(array_map(fn ($k) => config("specialties.items.{$k}.department"), $normalizedSpecs)));

            foreach ($deptsToEnsure as $dept) {
                Department::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'slug' => $dept['slug']],
                    ['name' => $dept['name'], 'is_active' => true]
                );
            }
        }

        if ($request->has('custom_prices')) {
            $data['custom_prices'] = $this->cleanCustomPrices($request->input('custom_prices'));
        }

        if ($request->filled('plan') && !$request->has('max_users') && !$request->has('max_patients')) {
            $limits = Tenant::PLAN_LIMITS[$request->plan] ?? null;
            if ($limits) {
                $data['max_users'] = $limits['max_users'];
                $data['max_patients'] = $limits['max_patients'];
            }
        }

        $tenant->update($data);

        return $this->sendResponse($tenant->fresh()->loadCount(['users', 'patients', 'visits', 'invoices']), 'Tenant updated successfully');
    }

    public function suspend($id)
    {
        $tenant = Tenant::find($id);

        if (!$tenant) {
            return $this->sendError('Tenant not found', 404);
        }

        $tenant->update(['status' => 'suspended']);

        return $this->sendResponse($tenant->fresh(), 'Tenant suspended successfully');
    }

    public function activate($id)
    {
        $tenant = Tenant::find($id);

        if (!$tenant) {
            return $this->sendError('Tenant not found', 404);
        }

        $tenant->update(['status' => 'active']);

        return $this->sendResponse($tenant->fresh(), 'Tenant activated successfully');
    }

    public function destroy($id)
    {
        $tenant = Tenant::find($id);

        if (!$tenant) {
            return $this->sendError('Tenant not found', 404);
        }

        $tenant->delete();

        return $this->sendResponse(null, 'Tenant deleted successfully');
    }
}
