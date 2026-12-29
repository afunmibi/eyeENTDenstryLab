<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DentalSuiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_dental_clinic_can_manage_odontogram_treatment_plans_and_lab_cases(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Smile Care Dental',
            'specialties' => ['dental'],
            'admin_name' => 'Dr Smile',
            'admin_email' => 'drsmile@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        $patient = $this->postJson('/api/patients', [
            'first_name' => 'Ada',
            'last_name' => 'Obi',
            'date_of_birth' => '1992-05-15',
            'gender' => 'female',
            'phone' => '08091234567',
        ], $headers)->assertStatus(201);
        $pid = $patient->json('data.id');

        // 1. Update tooth #16
        $this->putJson("/api/dental/chart/{$pid}/tooth", [
            'tooth_number' => '16',
            'condition' => 'caries',
            'surface' => 'MOD',
            'notes' => 'Deep mesial caries',
        ], $headers)->assertStatus(200)
          ->assertJsonPath('data.condition', 'caries');

        $this->getJson("/api/dental/chart/{$pid}", $headers)
            ->assertStatus(200)
            ->assertJsonPath('data.teeth.16.condition', 'caries');

        // 2. Treatment plan + item completion
        $plan = $this->postJson('/api/dental/treatment-plans', [
            'patient_id' => $pid,
            'title' => 'Tooth 16 Restoration',
            'items' => [
                ['tooth_number' => '16', 'procedure_name' => 'Root Canal', 'cost' => 45000],
                ['tooth_number' => '16', 'procedure_name' => 'Zirconia Crown', 'cost' => 85000],
            ],
        ], $headers)->assertStatus(201)
          ->assertJsonPath('data.total_cost', '130000.00');

        $planId = $plan->json('data.id');
        $itemId = $plan->json('data.items.0.id');
        $this->postJson("/api/dental/treatment-plans/{$planId}/items/{$itemId}/toggle", [], $headers)
            ->assertStatus(200)
            ->assertJsonPath('data.items.0.status', 'completed');

        // 3. Dental lab case
        $case = $this->postJson('/api/dental/lab-cases', [
            'patient_id' => $pid,
            'lab_name' => 'Lagos Crown Lab',
            'case_type' => 'Zirconia Crown',
            'tooth_numbers' => '16',
            'shade' => 'A2',
            'cost' => 35000,
        ], $headers)->assertStatus(201);

        $this->putJson('/api/dental/lab-cases/' . $case->json('data.id') . '/status', [
            'status' => 'fitted',
        ], $headers)->assertStatus(200)
          ->assertJsonPath('data.status', 'fitted');

        // 4. Pharmacy-only clinic is strictly blocked
        $this->app['auth']->forgetGuards();
        $pharm = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Pharm Only',
            'specialties' => ['pharmacy'],
            'admin_name' => 'Pharm',
            'admin_email' => 'pharmonly2@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $pHeaders = ['Authorization' => 'Bearer ' . $pharm->json('data.token')];

        $this->getJson('/api/dental/treatment-plans', $pHeaders)->assertStatus(403);
        $this->getJson('/api/dental/lab-cases', $pHeaders)->assertStatus(403);
    }
}
