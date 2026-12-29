<?php

namespace Database\Seeders;

use App\Models\Branch;
use App\Models\Tenant;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;

class TenantSeeder extends Seeder
{
    public function run(): void
    {
        $tenant = Tenant::firstOrCreate(
            ['slug' => 'demo-clinic'],
            [
                'name' => 'Demo Eye, ENT & Dental Clinic',
                'email' => 'info@democlinic.local',
                'phone' => '+254700000000',
                'address' => '123 Medical Plaza, Nairobi',
                'plan' => 'pro',
                'status' => 'active',
                'max_users' => Tenant::PLAN_LIMITS['pro']['max_users'],
                'max_patients' => Tenant::PLAN_LIMITS['pro']['max_patients'],
            ]
        );

        TenantContext::set($tenant->id);

        Branch::firstOrCreate(
            ['tenant_id' => $tenant->id, 'slug' => 'main-branch'],
            [
                'name' => 'Main Branch',
                'email' => $tenant->email,
                'phone' => $tenant->phone,
                'address' => $tenant->address,
                'is_active' => true,
            ]
        );
    }
}
