<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EyeAndAdminSuiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_eye_clinic_can_manage_optical_rx_surgeries_availability_messages_and_audit_logs(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'ClearVision Eye Center',
            'specialties' => ['eye'],
            'admin_name' => 'Dr Vision',
            'admin_email' => 'drvision@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];
        $userId = $reg->json('data.user.id');

        $patient = $this->postJson('/api/patients', [
            'first_name' => 'Chidi',
            'last_name' => 'Eze',
            'date_of_birth' => '1988-08-20',
            'gender' => 'male',
            'phone' => '08051112222',
        ], $headers)->assertStatus(201);
        $pid = $patient->json('data.id');

        // 1. Optical Prescription
        $rx = $this->postJson('/api/eye/optical-prescriptions', [
            'patient_id' => $pid,
            'od_sphere' => '-1.50',
            'od_cylinder' => '-0.50',
            'od_axis' => '90',
            'os_sphere' => '-1.25',
            'pd_distance' => '63',
            'lens_type' => 'blue_cut',
        ], $headers)->assertStatus(201);

        $this->putJson('/api/eye/optical-prescriptions/' . $rx->json('data.id') . '/status', [
            'status' => 'dispensed',
        ], $headers)->assertStatus(200)
          ->assertJsonPath('data.status', 'dispensed');

        // 2. Eye Surgery
        $surg = $this->postJson('/api/eye/surgeries', [
            'patient_id' => $pid,
            'surgery_type' => 'Cataract Extraction + IOL',
            'eye_side' => 'OD',
            'scheduled_date' => now()->addDays(2)->toDateTimeString(),
            'iol_power' => '+21.5 D',
            'cost' => 250000,
        ], $headers)->assertStatus(201);

        $this->putJson('/api/eye/surgeries/' . $surg->json('data.id') . '/status', [
            'status' => 'completed',
        ], $headers)->assertStatus(200)
          ->assertJsonPath('data.status', 'completed');

        // 3. Doctor Availability
        $this->postJson('/api/doctor-availabilities', [
            'day_of_week' => 'monday',
            'start_time' => '09:00',
            'end_time' => '16:00',
            'slot_minutes' => 30,
        ], $headers)->assertStatus(201);

        // 4. Staff Messaging
        $this->postJson('/api/messages', [
            'recipient_id' => $userId,
            'subject' => 'Theatre Ready',
            'body' => 'Cataract pack sterilized.',
        ], $headers)->assertStatus(201);

        // 5. Transactions & Audit Logs
        $this->getJson('/api/billing/transactions', $headers)->assertStatus(200);
        $this->getJson('/api/audit-logs', $headers)->assertStatus(200);

        // 6. Dental-only clinic blocked from Eye Optical Rx & Surgeries
        $this->app['auth']->forgetGuards();
        $dental = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Dental Block Test',
            'specialties' => ['dental'],
            'admin_name' => 'Dentist',
            'admin_email' => 'dentalblock@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $dHeaders = ['Authorization' => 'Bearer ' . $dental->json('data.token')];

        $this->getJson('/api/eye/optical-prescriptions', $dHeaders)->assertStatus(403);
        $this->getJson('/api/eye/surgeries', $dHeaders)->assertStatus(403);
    }
}
