<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HmoNhiaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_clinic_can_seed_nigerian_nhia_hmos_enroll_patients_and_process_copay_claims(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Lagos Eye & Dental',
            'specialties' => ['eye', 'dental'],
            'admin_name' => 'Clinic Owner',
            'admin_email' => 'hmoowner@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        // 1. Seed default Nigerian NHIA/HMO schemes
        $seeded = $this->postJson('/api/hmo/providers/seed-defaults', [], $headers)
            ->assertStatus(200);
        $nhia = collect($seeded->json('data'))->firstWhere('code', 'NHIA');
        $this->assertNotNull($nhia);
        $this->assertEquals('90.00', $nhia['coverage_percent']);

        // 2. Create patient & enroll into NHIA
        $patient = $this->postJson('/api/patients', [
            'first_name' => 'Bola',
            'last_name' => 'Adeyemi',
            'date_of_birth' => '1985-03-10',
            'gender' => 'female',
            'phone' => '08023334444',
        ], $headers)->assertStatus(201);
        $pid = $patient->json('data.id');

        $enrollment = $this->postJson('/api/hmo/enrollments', [
            'patient_id' => $pid,
            'hmo_provider_id' => $nhia['id'],
            'enrollee_id' => 'NHIA/LAG/2026/00142',
            'plan_name' => 'NHIA Formal Sector',
            'relationship' => 'principal',
        ], $headers)->assertStatus(201);

        // 3. Submit NHIA Claim with PA Code (₦50,000 total -> 90% = ₦45,000 NHIA, 10% = ₦5,000 Patient Co-Pay)
        $claim = $this->postJson('/api/hmo/claims', [
            'hmo_provider_id' => $nhia['id'],
            'patient_id' => $pid,
            'enrollment_id' => $enrollment->json('data.id'),
            'pa_code' => 'PA-NHIA-88412',
            'diagnosis' => 'Glaucoma Follow-up',
            'service_description' => 'Consultation + Visual Field + Eye Drops',
            'service_date' => now()->toDateString(),
            'total_amount' => 50000,
        ], $headers)->assertStatus(201)
          ->assertJsonPath('data.hmo_amount', '45000.00')
          ->assertJsonPath('data.copay_amount', '5000.00');

        // 4. Mark claim as paid and check summary
        $this->putJson('/api/hmo/claims/' . $claim->json('data.id') . '/status', [
            'status' => 'paid',
        ], $headers)->assertStatus(200)
          ->assertJsonPath('data.status', 'paid');

        $this->getJson('/api/hmo/summary', $headers)
            ->assertStatus(200)
            ->assertJsonPath('data.paid_claims_amount', 45000)
            ->assertJsonPath('data.total_copay', 5000)
            ->assertJsonPath('data.active_enrollees', 1);
    }
}
