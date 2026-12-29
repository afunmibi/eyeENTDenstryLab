<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PriceAdjustmentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_super_admin_can_adjust_subscription_prices_and_specialty_overrides(): void
    {
        $adminRole = Role::where('slug', 'admin')->firstOrFail();

        User::create([
            'tenant_id' => null,
            'role_id' => $adminRole->id,
            'name' => 'Super Admin',
            'email' => 'sa@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
            'is_super_admin' => true,
        ]);

        $saLogin = $this->postJson('/api/login', [
            'email' => 'sa@example.test',
            'password' => 'password123',
        ])->assertStatus(200);

        $saHeaders = ['Authorization' => 'Bearer ' . $saLogin->json('data.token')];

        $this->putJson('/api/super-admin/pricing', [
            'plans' => [
                'monthly' => 60000,
                'quarterly' => 165000,
                'biannual' => 300000,
                'annual' => 550000,
            ],
            'specialty_prices' => [
                'all' => [
                    'monthly' => 120000,
                ],
            ],
            'trial_days' => 21,
            'bank' => [
                'bank_name' => 'GTBank',
                'account_name' => 'EyeENT HMS Ltd',
                'account_number' => '0123456789',
                'instructions' => 'Include reference',
            ],
        ], $saHeaders)->assertStatus(200);

        // Public pricing reflects updated base prices & trial days
        $public = $this->getJson('/api/pricing')->assertStatus(200);
        $publicPlans = collect($public->json('data.plans'))->keyBy('key');
        $this->assertEquals(60000, $publicPlans['monthly']['price']);
        $this->assertEquals(550000, $publicPlans['annual']['price']);
        $this->assertEquals(21, $public->json('data.trial_days'));

        // Specialty override applies for 'all'
        $override = $this->getJson('/api/pricing?specialty=all')->assertStatus(200);
        $overridePlans = collect($override->json('data.plans'))->keyBy('key');
        $this->assertEquals(120000, $overridePlans['monthly']['price']);

        // Non-super-admin cannot adjust platform pricing
        $this->app['auth']->forgetGuards();
        $clinicReg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Regular Clinic',
            'specialty' => 'pharmacy',
            'admin_name' => 'Owner',
            'admin_email' => 'regular@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $clinicHeaders = ['Authorization' => 'Bearer ' . $clinicReg->json('data.token')];
        $this->putJson('/api/super-admin/pricing', [
            'plans' => ['monthly' => 100, 'quarterly' => 200, 'biannual' => 300, 'annual' => 400],
            'trial_days' => 30,
            'bank' => ['bank_name' => 'X', 'account_name' => 'Y', 'account_number' => '123'],
        ], $clinicHeaders)->assertStatus(403);
    }

    public function test_clinic_can_create_and_adjust_service_lab_and_radiology_prices(): void
    {
        $multiReg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'All Care Hospital',
            'specialty' => 'all',
            'admin_name' => 'Admin All',
            'admin_email' => 'adminall@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $multiHeaders = ['Authorization' => 'Bearer ' . $multiReg->json('data.token')];

        // Service price CRUD
        $srv = $this->postJson('/api/service-prices', [
            'name' => 'General Consultation',
            'category' => 'consultation',
            'price' => 5000,
        ], $multiHeaders)->assertStatus(201);
        $srvId = $srv->json('data.id');

        $this->putJson("/api/service-prices/{$srvId}", [
            'price' => 7500,
        ], $multiHeaders)->assertStatus(200)
          ->assertJsonPath('data.price', '7500.00');

        // Lab test price create & update
        $lab = $this->postJson('/api/lab/tests', [
            'name' => 'Malaria Parasite',
            'price' => 3000,
        ], $multiHeaders)->assertStatus(201);
        $labId = $lab->json('data.id');

        $this->putJson("/api/lab/tests/{$labId}", [
            'price' => 4500,
        ], $multiHeaders)->assertStatus(200)
          ->assertJsonPath('data.price', '4500.00');

        // Radiology test price create & update
        $rad = $this->postJson('/api/radiology/tests', [
            'name' => 'Chest X-Ray',
            'price' => 12000,
        ], $multiHeaders)->assertStatus(201);
        $radId = $rad->json('data.id');

        $this->putJson("/api/radiology/tests/{$radId}", [
            'price' => 15000,
        ], $multiHeaders)->assertStatus(200)
          ->assertJsonPath('data.price', '15000.00');

        // Tenant isolation: Pharmacy clinic cannot see Multi-Specialty clinic's service prices
        $this->app['auth']->forgetGuards();
        $pharmReg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Isolated Pharma',
            'specialty' => 'pharmacy',
            'admin_name' => 'Pharm Owner',
            'admin_email' => 'isopharma@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $pharmHeaders = ['Authorization' => 'Bearer ' . $pharmReg->json('data.token')];
        $this->getJson('/api/service-prices', $pharmHeaders)
            ->assertStatus(200)
            ->assertJsonCount(0, 'data.data');

        $pharmSrv = $this->postJson('/api/service-prices', [
            'name' => 'Medication Counseling',
            'category' => 'pharmacy',
            'price' => 2000,
        ], $pharmHeaders)->assertStatus(201);

        $this->putJson('/api/service-prices/' . $pharmSrv->json('data.id'), [
            'price' => 2500,
        ], $pharmHeaders)->assertStatus(200)
          ->assertJsonPath('data.price', '2500.00');
    }
}
