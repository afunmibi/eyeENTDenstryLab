<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ClientCustomPricingAndSettingsTest extends TestCase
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
            'name' => 'Platform Super Admin',
            'email' => 'platformsa@example.test',
            'password' => Hash::make('password123'),
            'is_active' => true,
            'is_super_admin' => true,
        ]);

        $login = $this->postJson('/api/login', [
            'email' => 'platformsa@example.test',
            'password' => 'password123',
        ])->assertStatus(200);

        return ['Authorization' => 'Bearer ' . $login->json('data.token')];
    }

    public function test_client_custom_subscription_prices_override_specialty_and_global_prices(): void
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
                'dental' => [
                    'monthly' => 65000,
                ],
            ],
            'trial_days' => 14,
        ], $saHeaders)->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $regA = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Dental Client A',
            'specialty' => 'dental',
            'admin_name' => 'Dentist A',
            'admin_email' => 'dentala@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $tenantAId = $regA->json('data.tenant.id');
        $headersA = ['Authorization' => 'Bearer ' . $regA->json('data.token')];

        $regB = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Dental Client B',
            'specialty' => 'dental',
            'admin_name' => 'Dentist B',
            'admin_email' => 'dentalb@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $headersB = ['Authorization' => 'Bearer ' . $regB->json('data.token')];

        // Super Admin assigns custom prices only to Client A
        $this->app['auth']->forgetGuards();
        $this->putJson("/api/super-admin/tenants/{$tenantAId}", [
            'custom_prices' => [
                'monthly' => 35000,
                'annual' => 320000,
            ],
        ], $saHeaders)->assertStatus(200)
          ->assertJsonPath('data.custom_prices.monthly', 35000);

        // Client A sees client_custom price and is charged 35000
        $this->app['auth']->forgetGuards();
        $subA = $this->getJson('/api/subscription', $headersA)->assertStatus(200);
        $plansA = collect($subA->json('data.plans'))->keyBy('key');
        $this->assertEquals(35000, $plansA['monthly']['price']);
        $this->assertEquals('client_custom', $plansA['monthly']['price_source']);
        $this->assertEquals(320000, $plansA['annual']['price']);

        $this->postJson('/api/subscription/payments', [
            'plan_key' => 'monthly',
            'payer_name' => 'Dentist A',
            'paid_on' => now()->toDateString(),
        ], $headersA)->assertStatus(201)
          ->assertJsonPath('data.amount', '35000.00');

        // Client B sees specialty price (65000)
        $this->app['auth']->forgetGuards();
        $subB = $this->getJson('/api/subscription', $headersB)->assertStatus(200);
        $plansB = collect($subB->json('data.plans'))->keyBy('key');
        $this->assertEquals(65000, $plansB['monthly']['price']);
        $this->assertEquals('specialty', $plansB['monthly']['price_source']);
    }

    public function test_platform_and_client_bank_accounts_are_strictly_isolated(): void
    {
        $saHeaders = $this->loginAsSuperAdmin();

        $plat1 = $this->postJson('/api/super-admin/banks', [
            'bank_name' => 'GTBank Platform',
            'account_name' => 'SaaS Platform Ltd',
            'account_number' => '0111111111',
            'is_default' => true,
        ], $saHeaders)->assertStatus(201);
        $plat1Id = $plat1->json('data.id');

        $this->postJson('/api/super-admin/banks', [
            'bank_name' => 'Zenith Platform',
            'account_name' => 'SaaS Platform Ltd',
            'account_number' => '0222222222',
        ], $saHeaders)->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $regA = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Bank Clinic A',
            'specialty' => 'pharmacy',
            'admin_name' => 'Owner A',
            'admin_email' => 'banka@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $headersA = ['Authorization' => 'Bearer ' . $regA->json('data.token')];

        $regB = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Bank Clinic B',
            'specialty' => 'dental',
            'admin_name' => 'Owner B',
            'admin_email' => 'bankb@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $headersB = ['Authorization' => 'Bearer ' . $regB->json('data.token')];

        $bankA = $this->postJson('/api/banks', [
            'bank_name' => 'Access Clinic A',
            'account_name' => 'Bank Clinic A Ltd',
            'account_number' => '0333333333',
        ], $headersA)->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $bankB = $this->postJson('/api/banks', [
            'bank_name' => 'UBA Clinic B',
            'account_name' => 'Bank Clinic B Ltd',
            'account_number' => '0444444444',
        ], $headersB)->assertStatus(201);
        $bankBId = $bankB->json('data.id');

        // Client A sees ONLY Client A's clinic bank on /api/banks
        $this->app['auth']->forgetGuards();
        $listA = $this->getJson('/api/banks', $headersA)->assertStatus(200);
        $this->assertCount(1, $listA->json('data'));
        $this->assertEquals($bankA->json('data.id'), $listA->json('data.0.id'));

        // Client A cannot modify or delete Client B's bank or platform bank
        $this->putJson("/api/banks/{$bankBId}", ['bank_name' => 'Hacked'], $headersA)->assertStatus(404);
        $this->deleteJson("/api/banks/{$bankBId}", [], $headersA)->assertStatus(404);
        $this->putJson("/api/banks/{$plat1Id}", ['bank_name' => 'Hacked'], $headersA)->assertStatus(404);

        // Client A's /api/subscription lists ONLY the 2 global platform banks
        $subA = $this->getJson('/api/subscription', $headersA)->assertStatus(200);
        $this->assertCount(2, $subA->json('data.banks'));
        $this->assertEquals('GTBank Platform', $subA->json('data.banks.0.bank_name'));

        // Client A can submit a payment referencing platform bank 1
        $this->postJson('/api/subscription/payments', [
            'plan_key' => 'monthly',
            'bank_account_id' => $plat1Id,
            'payer_name' => 'Owner A',
            'paid_on' => now()->toDateString(),
        ], $headersA)->assertStatus(201)
          ->assertJsonPath('data.bank_account_id', $plat1Id);
    }

    public function test_global_admin_settings_and_client_settings_are_strictly_separated(): void
    {
        $saHeaders = $this->loginAsSuperAdmin();

        $this->putJson('/api/super-admin/settings', [
            'platform_name' => 'MedCloud NG',
            'support_email' => 'help@medcloud.ng',
            'allow_self_registration' => true,
        ], $saHeaders)->assertStatus(200)
          ->assertJsonPath('data.platform_name', 'MedCloud NG');

        // Landing page reflects global platform_name
        $this->get('/')->assertStatus(200)->assertSee('MedCloud NG');

        $this->app['auth']->forgetGuards();
        $regA = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Sunrise Dental',
            'specialty' => 'dental',
            'admin_name' => 'Owner A',
            'admin_email' => 'seta@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $headersA = ['Authorization' => 'Bearer ' . $regA->json('data.token')];

        $regB = $this->postJson('/api/saas/register', [
            'clinic_name' => 'City Pharmacy',
            'specialty' => 'pharmacy',
            'admin_name' => 'Owner B',
            'admin_email' => 'setb@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $headersB = ['Authorization' => 'Bearer ' . $regB->json('data.token')];

        $this->putJson('/api/settings', [
            'clinic_name' => 'Sunrise Dental',
            'invoice_prefix' => 'SUN',
            'tax_rate' => '7.5',
        ], $headersA)->assertStatus(200)
          ->assertJsonPath('data.invoice_prefix', 'SUN');

        $this->app['auth']->forgetGuards();
        $this->putJson('/api/settings', [
            'clinic_name' => 'City Pharmacy',
            'invoice_prefix' => 'CTY',
        ], $headersB)->assertStatus(200)
          ->assertJsonPath('data.invoice_prefix', 'CTY');

        // Verify isolation
        $this->app['auth']->forgetGuards();
        $getA = $this->getJson('/api/settings', $headersA)->assertStatus(200);
        $this->assertEquals('SUN', $getA->json('data.invoice_prefix'));
        $this->assertArrayNotHasKey('platform_name', $getA->json('data'));

        $this->app['auth']->forgetGuards();
        $getB = $this->getJson('/api/settings', $headersB)->assertStatus(200);
        $this->assertEquals('CTY', $getB->json('data.invoice_prefix'));

        // Client A cannot modify global admin settings
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/super-admin/settings', [
            'platform_name' => 'Hacked Name',
        ], $headersA)->assertStatus(403);
    }
}
