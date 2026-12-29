<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClinicStaffRolesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_clinic_can_create_doctor_nurse_accountant_desk_officer_and_cashier_with_scoped_access(): void
    {
        // Register a Dental Clinic (owner is Admin)
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Apex Dental Clinic',
            'specialties' => ['dental'],
            'admin_name' => 'Clinic Admin',
            'admin_email' => 'apexadmin@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $adminHeaders = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        // Admin creates Accountant, Front Desk Officer, Nurse, and Doctor
        foreach ([
            ['Accountant Jane', 'acc@example.test', 'accountant'],
            ['Desk Officer Sam', 'desk@example.test', 'desk-officer'],
            ['Nurse Joy', 'nurse@example.test', 'nurse'],
            ['Dr Mike', 'drmike@example.test', 'doctor'],
        ] as [$name, $email, $role]) {
            $this->postJson('/api/users', [
                'name' => $name,
                'email' => $email,
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'role' => $role,
            ], $adminHeaders)->assertStatus(201);
        }

        // 1. Accountant / Finance -> lands on /billing, accesses finance & reports, blocked from dental & admin
        $this->app['auth']->forgetGuards();
        $accLogin = $this->postJson('/api/login', ['email' => 'acc@example.test', 'password' => 'password123'])
            ->assertStatus(200)
            ->assertJsonPath('data.home_path', '/billing');
        $accHeaders = ['Authorization' => 'Bearer ' . $accLogin->json('data.token')];

        $this->getJson('/api/billing/invoices', $accHeaders)->assertStatus(200);
        $this->getJson('/api/reports/revenue', $accHeaders)->assertStatus(200);
        $this->getJson('/api/audit-logs', $accHeaders)->assertStatus(200);
        $this->getJson('/api/dental-exams', $accHeaders)->assertStatus(403);
        $this->putJson('/api/settings', ['clinic_name' => 'Hack'], $accHeaders)->assertStatus(403);

        // 2. Front Desk Officer -> lands on /patients, accesses front desk + billing, blocked from dental & admin
        $this->app['auth']->forgetGuards();
        $deskLogin = $this->postJson('/api/login', ['email' => 'desk@example.test', 'password' => 'password123'])
            ->assertStatus(200)
            ->assertJsonPath('data.home_path', '/patients');
        $deskHeaders = ['Authorization' => 'Bearer ' . $deskLogin->json('data.token')];

        $this->getJson('/api/patients', $deskHeaders)->assertStatus(200);
        $this->getJson('/api/queues', $deskHeaders)->assertStatus(200);
        $this->getJson('/api/billing/invoices', $deskHeaders)->assertStatus(200);
        $this->getJson('/api/dental-exams', $deskHeaders)->assertStatus(403);
        $this->getJson('/api/reports/revenue', $deskHeaders)->assertStatus(403);

        // 3. Nurse -> lands on /queues, accesses clinical core & prescriptions, blocked from billing & admin
        $this->app['auth']->forgetGuards();
        $nurseLogin = $this->postJson('/api/login', ['email' => 'nurse@example.test', 'password' => 'password123'])
            ->assertStatus(200)
            ->assertJsonPath('data.home_path', '/queues');
        $nurseHeaders = ['Authorization' => 'Bearer ' . $nurseLogin->json('data.token')];

        $this->getJson('/api/queues', $nurseHeaders)->assertStatus(200);
        $this->getJson('/api/prescriptions', $nurseHeaders)->assertStatus(200);
        $this->getJson('/api/billing/invoices', $nurseHeaders)->assertStatus(403);
        $this->putJson('/api/settings', ['clinic_name' => 'Hack'], $nurseHeaders)->assertStatus(403);

        // 4. Doctor -> lands on /dental-clinic, accesses dental & consultations, blocked from admin settings
        $this->app['auth']->forgetGuards();
        $docLogin = $this->postJson('/api/login', ['email' => 'drmike@example.test', 'password' => 'password123'])
            ->assertStatus(200)
            ->assertJsonPath('data.home_path', '/dental-clinic');
        $docHeaders = ['Authorization' => 'Bearer ' . $docLogin->json('data.token')];

        $this->getJson('/api/dental-exams', $docHeaders)->assertStatus(200);
        $this->getJson('/api/consultations', $docHeaders)->assertStatus(200);
        $this->putJson('/api/settings', ['clinic_name' => 'Hack'], $docHeaders)->assertStatus(403);

        // 5. Cashier in a Pharmacy-only clinic -> lands on /pharmacy/pos
        $this->app['auth']->forgetGuards();
        $pharm = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Cashier Pharmacy',
            'specialties' => ['pharmacy'],
            'admin_name' => 'Pharm Admin',
            'admin_email' => 'pharmadm@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $pAdminHeaders = ['Authorization' => 'Bearer ' . $pharm->json('data.token')];

        $this->postJson('/api/users', [
            'name' => 'POS Cashier',
            'email' => 'cashier@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'cashier',
        ], $pAdminHeaders)->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $cashierLogin = $this->postJson('/api/login', ['email' => 'cashier@example.test', 'password' => 'password123'])
            ->assertStatus(200)
            ->assertJsonPath('data.home_path', '/pharmacy/pos');
        $cashierHeaders = ['Authorization' => 'Bearer ' . $cashierLogin->json('data.token')];

        $this->getJson('/api/pharmacy/sales', $cashierHeaders)->assertStatus(200);
        $this->getJson('/api/billing/invoices', $cashierHeaders)->assertStatus(200);
        $this->putJson('/api/settings', ['clinic_name' => 'Hack'], $cashierHeaders)->assertStatus(403);
    }
}
