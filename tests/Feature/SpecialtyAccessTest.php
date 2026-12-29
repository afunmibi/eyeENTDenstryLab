<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SpecialtyAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_pharmacy_registration_redirects_to_pharmacy_and_blocks_dental(): void
    {
        $res = $this->postJson('/api/saas/register', [
            'clinic_name' => 'City Care Pharmacy',
            'specialty' => 'pharmacy',
            'admin_name' => 'Pharm One',
            'admin_email' => 'pharm1@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.tenant.specialty', 'pharmacy')
            ->assertJsonPath('data.user.effective_specialty', 'pharmacy')
            ->assertJsonPath('data.user.home_path', '/pharmacy')
            ->assertJsonPath('data.home_path', '/pharmacy');

        $token = $res->json('data.token');
        $headers = ['Authorization' => "Bearer {$token}"];

        // Allowed for Pharmacy
        $this->getJson('/api/pharmacy/drugs', $headers)->assertStatus(200);
        $this->getJson('/api/pharmacy/stock-summary', $headers)->assertStatus(200);
        $this->getJson('/api/prescriptions', $headers)->assertStatus(200);
        $this->getJson('/api/patients', $headers)->assertStatus(200);

        // Strictly blocked for Pharmacy
        $this->getJson('/api/dental-exams', $headers)->assertStatus(403);
        $this->getJson('/api/eye-exams', $headers)->assertStatus(403);
        $this->getJson('/api/lab/tests', $headers)->assertStatus(403);
        $this->getJson('/api/dashboard/overview', $headers)->assertStatus(403);
    }

    public function test_dental_registration_redirects_to_dental_and_blocks_pharmacy(): void
    {
        $res = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Bright Smile Dental',
            'specialty' => 'dental',
            'admin_name' => 'Dr. Smile',
            'admin_email' => 'dentist1@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.tenant.specialty', 'dental')
            ->assertJsonPath('data.user.effective_specialty', 'dental')
            ->assertJsonPath('data.user.home_path', '/dental-clinic');

        $token = $res->json('data.token');
        $headers = ['Authorization' => "Bearer {$token}"];

        // Allowed for Dental
        $this->getJson('/api/dental-exams', $headers)->assertStatus(200);
        $this->getJson('/api/consultations', $headers)->assertStatus(200);

        // Strictly blocked for Dental
        $this->getJson('/api/pharmacy/drugs', $headers)->assertStatus(403);
        $this->getJson('/api/eye-exams', $headers)->assertStatus(403);
        $this->getJson('/api/dashboard/overview', $headers)->assertStatus(403);
    }

    public function test_login_returns_registered_specialty_home_path(): void
    {
        $this->postJson('/api/saas/register', [
            'clinic_name' => 'Pharma Login Test',
            'specialty' => 'pharmacy',
            'admin_name' => 'Pharm Login',
            'admin_email' => 'pharmlogin@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $login = $this->postJson('/api/login', [
            'email' => 'pharmlogin@example.test',
            'password' => 'password123',
        ]);

        $login->assertStatus(200)
            ->assertJsonPath('data.home_path', '/pharmacy')
            ->assertJsonPath('data.user.home_path', '/pharmacy')
            ->assertJsonPath('data.user.effective_specialty', 'pharmacy');
    }

    public function test_admin_on_all_specialty_controls_all_dashboards_while_staff_role_is_scoped(): void
    {
        $tenant = Tenant::create([
            'name' => 'Multi-Specialty Hospital',
            'slug' => 'multi-specialty-hospital',
            'specialty' => 'all',
            'plan' => 'pro',
            'status' => 'active',
            'max_users' => 100,
            'max_patients' => 25000,
        ]);

        $adminRole = Role::where('slug', 'admin')->firstOrFail();
        $pharmRole = Role::where('slug', 'pharmacist')->firstOrFail();

        User::create([
            'tenant_id' => $tenant->id,
            'role_id' => $adminRole->id,
            'name' => 'Hospital Admin',
            'email' => 'hospitaladmin@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        User::create([
            'tenant_id' => $tenant->id,
            'role_id' => $pharmRole->id,
            'name' => 'Staff Pharmacist',
            'email' => 'staffpharm@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        // Admin login -> full hospital access
        $adminLogin = $this->postJson('/api/login', [
            'email' => 'hospitaladmin@example.test',
            'password' => 'password123',
        ])->assertStatus(200)
          ->assertJsonPath('data.home_path', '/dashboard')
          ->assertJsonPath('data.user.effective_specialty', 'all');

        $adminHeaders = ['Authorization' => 'Bearer ' . $adminLogin->json('data.token')];
        $this->getJson('/api/dashboard/overview', $adminHeaders)->assertStatus(200);
        $this->getJson('/api/dental-exams', $adminHeaders)->assertStatus(200);
        $this->getJson('/api/pharmacy/drugs', $adminHeaders)->assertStatus(200);
        $this->getJson('/api/eye-exams', $adminHeaders)->assertStatus(200);
        $this->getJson('/api/lab/tests', $adminHeaders)->assertStatus(200);

        // Reset cached Sanctum RequestGuard user before switching to a different token
        $this->app['auth']->forgetGuards();

        // Staff Pharmacist login in same hospital -> scoped to pharmacy only
        $pharmLogin = $this->postJson('/api/login', [
            'email' => 'staffpharm@example.test',
            'password' => 'password123',
        ])->assertStatus(200)
          ->assertJsonPath('data.home_path', '/pharmacy')
          ->assertJsonPath('data.user.effective_specialty', 'pharmacy');

        $pharmHeaders = ['Authorization' => 'Bearer ' . $pharmLogin->json('data.token')];
        $this->getJson('/api/pharmacy/drugs', $pharmHeaders)->assertStatus(200);
        $this->getJson('/api/dental-exams', $pharmHeaders)->assertStatus(403);
    }

    public function test_registration_requires_valid_specialty(): void
    {
        $res = $this->postJson('/api/saas/register', [
            'clinic_name' => 'No Specialty Clinic',
            'admin_name' => 'Owner',
            'admin_email' => 'nospec@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $res->assertStatus(422)
            ->assertJsonValidationErrors(['specialty']);
    }
}
