<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TriageWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_nurse_can_record_walkin_emergency_triage_auto_create_visit_queue_and_retriage(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'General Multi Hospital',
            'specialties' => ['all'],
            'admin_name' => 'Hospital Admin',
            'admin_email' => 'hospadmin@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $adminHeaders = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        // Create a Nurse and an Accountant
        $this->postJson('/api/users', [
            'name' => 'Triage Nurse',
            'email' => 'triagenurse@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'nurse',
        ], $adminHeaders)->assertStatus(201);

        $this->postJson('/api/users', [
            'name' => 'Finance Staff',
            'email' => 'triageacc@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'accountant',
        ], $adminHeaders)->assertStatus(201);

        // Register a walk-in patient
        $patient = $this->postJson('/api/patients', [
            'first_name' => 'Musa',
            'last_name' => 'Ibrahim',
            'date_of_birth' => '1978-11-04',
            'gender' => 'male',
            'phone' => '08065554444',
        ], $adminHeaders)->assertStatus(201);
        $pid = $patient->json('data.id');

        // Login as Nurse
        $this->app['auth']->forgetGuards();
        $nurseLogin = $this->postJson('/api/login', [
            'email' => 'triagenurse@example.test',
            'password' => 'password123',
        ])->assertStatus(200);
        $nurseHeaders = ['Authorization' => 'Bearer ' . $nurseLogin->json('data.token')];

        // 1. Walk-in Emergency Triage (no visit_id supplied -> auto-creates Visit & Queue!)
        $triage = $this->postJson('/api/triage', [
            'patient_id' => $pid,
            'temperature' => 39.4,
            'blood_pressure_systolic' => 185,
            'blood_pressure_diastolic' => 118,
            'pulse_rate' => 126,
            'oxygen_saturation' => 91.5,
            'weight' => 82,
            'height' => 175,
            'pain_level' => 8,
            'priority' => 'emergency',
            'symptoms' => 'Severe chest tightness & high fever',
            'send_to_queue' => true,
        ], $nurseHeaders)->assertStatus(201);

        $triageId = $triage->json('data.id');
        $this->assertNotNull($triage->json('data.visit_id'));
        $triage->assertJsonPath('data.priority', 'emergency');

        // 2. Re-triage after stabilization
        $this->putJson("/api/triage/{$triageId}", [
            'temperature' => 37.6,
            'oxygen_saturation' => 98.0,
            'priority' => 'urgent',
        ], $nurseHeaders)->assertStatus(200)
          ->assertJsonPath('data.priority', 'urgent');

        // 3. Summary reflects today's triage
        $this->getJson('/api/triage/summary', $nurseHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.today_total', 1)
            ->assertJsonPath('data.urgent_count', 1);

        // 4. Accountant is blocked (403) from clinical triage
        $this->app['auth']->forgetGuards();
        $accLogin = $this->postJson('/api/login', [
            'email' => 'triageacc@example.test',
            'password' => 'password123',
        ])->assertStatus(200);
        $accHeaders = ['Authorization' => 'Bearer ' . $accLogin->json('data.token')];

        $this->getJson('/api/triage', $accHeaders)->assertStatus(403);
    }
}
