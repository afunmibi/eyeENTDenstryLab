<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MultiSpecialtyBundleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function loginAsSuperAdmin(): array
    {
        $adminRole = Role::where('slug', 'admin')->firstOrFail();
        User::create([
            'tenant_id' => null,
            'role_id' => $adminRole->id,
            'name' => 'Platform SA',
            'email' => 'bundlesa@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
            'is_super_admin' => true,
        ]);

        $login = $this->postJson('/api/login', [
            'email' => 'bundlesa@example.test',
            'password' => 'password123',
        ])->assertStatus(200);

        return ['Authorization' => 'Bearer ' . $login->json('data.token')];
    }

    public function test_client_can_register_pharmacy_and_dental_package_together_and_access_only_those_two(): void
    {
        $res = $this->postJson('/api/saas/register', [
            'clinic_name' => 'City Care Pharmacy & Dental',
            'specialties' => ['pharmacy', 'dental'],
            'admin_name' => 'Bundle Owner',
            'admin_email' => 'bundle@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $res->assertJsonPath('data.tenant.specialties', ['pharmacy', 'dental'])
            ->assertJsonPath('data.user.effective_specialties', ['pharmacy', 'dental']);

        $headers = ['Authorization' => 'Bearer ' . $res->json('data.token')];

        // Allowed for Pharmacy + Dental package
        $this->getJson('/api/pharmacy/drugs', $headers)->assertStatus(200);
        $this->getJson('/api/pharmacy/stock-summary', $headers)->assertStatus(200);
        $this->getJson('/api/dental-exams', $headers)->assertStatus(200);
        $this->getJson('/api/consultations', $headers)->assertStatus(200);
        $this->getJson('/api/prescriptions', $headers)->assertStatus(200);

        // Strictly blocked for unsubscribed specialties & global dashboard
        $this->getJson('/api/eye-exams', $headers)->assertStatus(403);
        $this->getJson('/api/ent-exams', $headers)->assertStatus(403);
        $this->getJson('/api/lab/tests', $headers)->assertStatus(403);
        $this->getJson('/api/radiology/tests', $headers)->assertStatus(403);
        $this->getJson('/api/dashboard/overview', $headers)->assertStatus(403);

        // Staff dentist inside the Pharmacy + Dental clinic is scoped strictly to dental
        $tenantId = $res->json('data.tenant.id');
        $dentistRole = Role::where('slug', 'dentist')->firstOrFail();
        User::create([
            'tenant_id' => $tenantId,
            'role_id' => $dentistRole->id,
            'name' => 'Staff Dentist',
            'email' => 'staffdentist@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
        ]);

        $this->app['auth']->forgetGuards();
        $dentistLogin = $this->postJson('/api/login', [
            'email' => 'staffdentist@example.test',
            'password' => 'password123',
        ])->assertStatus(200)
          ->assertJsonPath('data.user.effective_specialties', ['dental'])
          ->assertJsonPath('data.home_path', '/dental-clinic');

        $dentistHeaders = ['Authorization' => 'Bearer ' . $dentistLogin->json('data.token')];
        $this->getJson('/api/dental-exams', $dentistHeaders)->assertStatus(200);
        $this->getJson('/api/pharmacy/drugs', $dentistHeaders)->assertStatus(403);
    }

    public function test_combined_package_pricing_sums_selected_specialties_and_applies_bundle_discount(): void
    {
        $saHeaders = $this->loginAsSuperAdmin();

        $this->putJson('/api/super-admin/pricing', [
            'plans' => [
                'monthly' => 50000,
                'quarterly' => 135000,
                'biannual' => 255000,
                'annual' => 480000,
            ],
            'specialty_prices' => [
                'pharmacy' => ['monthly' => 40000],
                'dental' => ['monthly' => 50000],
            ],
            'bundle_discount_percent' => 10,
            'trial_days' => 14,
        ], $saHeaders)->assertStatus(200)
          ->assertJsonPath('data.bundle_discount_percent', 10);

        // (40000 + 50000) * 0.90 = 81000
        $preview = $this->getJson('/api/pricing?specialties=pharmacy,dental')->assertStatus(200);
        $monthly = collect($preview->json('data.plans'))->keyBy('key')['monthly'];
        $this->assertEquals(81000, $monthly['price']);
        $this->assertEquals('bundle', $monthly['price_source']);

        // Client registering Pharmacy + Dental pays 81000
        $this->app['auth']->forgetGuards();
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Bundle Billing Clinic',
            'specialties' => ['pharmacy', 'dental'],
            'admin_name' => 'Owner',
            'admin_email' => 'bundlebill@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];
        $this->postJson('/api/subscription/payments', [
            'plan_key' => 'monthly',
            'specialties' => ['pharmacy', 'dental'],
            'payer_name' => 'Owner',
            'paid_on' => now()->toDateString(),
        ], $headers)->assertStatus(201)
          ->assertJsonPath('data.amount', '81000.00')
          ->assertJsonPath('data.selected_specialties', ['pharmacy', 'dental']);
    }

    public function test_pharmacy_client_can_upgrade_to_pharmacy_plus_dental_on_payment_approval(): void
    {
        $saHeaders = $this->loginAsSuperAdmin();

        $this->app['auth']->forgetGuards();
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Upgradeable Pharmacy',
            'specialties' => ['pharmacy'],
            'admin_name' => 'Pharm Owner',
            'admin_email' => 'upgrade@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        // Initially blocked from Dental
        $this->getJson('/api/dental-exams', $headers)->assertStatus(403);

        // Submit payment upgrading to Pharmacy + Dental
        $pay = $this->postJson('/api/subscription/payments', [
            'plan_key' => 'monthly',
            'specialties' => ['pharmacy', 'dental'],
            'payer_name' => 'Pharm Owner',
            'paid_on' => now()->toDateString(),
        ], $headers)->assertStatus(201);
        $paymentId = $pay->json('data.id');

        // Still blocked BEFORE approval
        $this->getJson('/api/dental-exams', $headers)->assertStatus(403);

        // Super Admin approves payment -> Dental unlocks!
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/super-admin/payments/{$paymentId}/approve", [], $saHeaders)
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/pharmacy/drugs', $headers)->assertStatus(200);
        $this->getJson('/api/dental-exams', $headers)->assertStatus(200);
        $this->getJson('/api/user', $headers)
            ->assertStatus(200)
            ->assertJsonPath('data.tenant.specialties', ['pharmacy', 'dental']);
    }

    public function test_super_admin_can_manually_record_and_auto_approve_subscription_payment(): void
    {
        $saHeaders = $this->loginAsSuperAdmin();

        $this->app['auth']->forgetGuards();
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Direct Transfer Pharmacy',
            'specialties' => ['pharmacy'],
            'admin_name' => 'Direct Owner',
            'admin_email' => 'direct@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $tenantId = $reg->json('data.tenant.id');
        $clinicHeaders = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        $this->app['auth']->forgetGuards();
        $record = $this->postJson('/api/super-admin/payments', [
            'tenant_id' => $tenantId,
            'plan_key' => 'quarterly',
            'specialties' => ['pharmacy', 'dental'],
            'amount' => 240000,
            'payer_name' => 'Direct Bank Alert',
            'payer_bank' => 'GTBank',
            'paid_on' => now()->toDateString(),
            'note' => 'NIP transfer confirmed',
            'auto_approve' => true,
        ], $saHeaders)->assertStatus(201);

        $record->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.amount', '240000.00')
            ->assertJsonPath('data.selected_specialties', ['pharmacy', 'dental']);

        $this->getJson('/api/super-admin/payments/summary', $saHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.confirmed_revenue', 240000)
            ->assertJsonPath('data.approved_count', 1)
            ->assertJsonPath('data.pending_count', 0);

        $this->getJson('/api/super-admin/payments?search=Direct+Bank', $saHeaders)
            ->assertStatus(200)
            ->assertJsonCount(1, 'data.data');

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user', $clinicHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.tenant.specialties', ['pharmacy', 'dental'])
            ->assertJsonPath('data.tenant.status', 'active');
    }
}
