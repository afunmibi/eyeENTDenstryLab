<?php

namespace Tests\Feature;

use App\Models\Bed;
use App\Models\Consultation;
use App\Models\Invoice;
use App\Models\LabRequest;
use App\Models\LabTest;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\RadiologyRequest;
use App\Models\RadiologyTest;
use App\Models\Room;
use App\Models\Visit;
use App\Models\Ward;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentClearanceGateTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_lab_radiology_and_pharmacy_are_gated_until_payment_or_pa_code_or_private_exempt(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Gated Care Hospital',
            'specialties' => ['all'],
            'admin_name' => 'Admin',
            'admin_email' => 'gateadmin@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];
        $tenantId = $reg->json('data.tenant.id');
        $userId = $reg->json('data.user.id');

        // 1. Cash patient
        $cashPat = $this->postJson('/api/patients', [
            'first_name' => 'Cash',
            'last_name' => 'Patient',
            'date_of_birth' => '1990-01-01',
            'gender' => 'male',
            'phone' => '08011112222',
            'patient_type' => 'cash',
        ], $headers)->assertStatus(201)->json('data');

        // 2. NHIA patient
        $nhiaPat = $this->postJson('/api/patients', [
            'first_name' => 'Nhia',
            'last_name' => 'Enrollee',
            'date_of_birth' => '1988-02-02',
            'gender' => 'female',
            'phone' => '08022223333',
            'patient_type' => 'nhia',
        ], $headers)->assertStatus(201)->json('data');

        // 3. Private exempt patient
        $privPat = $this->postJson('/api/patients', [
            'first_name' => 'Private',
            'last_name' => 'VIP',
            'date_of_birth' => '1985-03-03',
            'gender' => 'male',
            'phone' => '08033334444',
            'patient_type' => 'private',
        ], $headers)->assertStatus(201)->json('data');

        $labTest = LabTest::create(['tenant_id' => $tenantId, 'name' => 'FBC', 'code' => 'LAB-FBC', 'category' => 'Hematology', 'price' => 5000]);
        $radTest = RadiologyTest::create(['tenant_id' => $tenantId, 'name' => 'Chest X-Ray', 'code' => 'RAD-CXR', 'category' => 'X-Ray', 'price' => 12000]);

        $visitCash = Visit::create(['tenant_id' => $tenantId, 'patient_id' => $cashPat['id'], 'visit_number' => 'VIS-CASH-1', 'visit_type' => 'opd', 'status' => 'waiting', 'arrival_time' => now()]);
        $visitNhia = Visit::create(['tenant_id' => $tenantId, 'patient_id' => $nhiaPat['id'], 'visit_number' => 'VIS-NHIA-1', 'visit_type' => 'opd', 'status' => 'waiting', 'arrival_time' => now()]);
        $visitPriv = Visit::create(['tenant_id' => $tenantId, 'patient_id' => $privPat['id'], 'visit_number' => 'VIS-PRIV-1', 'visit_type' => 'opd', 'status' => 'waiting', 'arrival_time' => now()]);

        $cashLab = LabRequest::create(['tenant_id' => $tenantId, 'visit_id' => $visitCash->id, 'patient_id' => $cashPat['id'], 'doctor_id' => $userId, 'lab_test_id' => $labTest->id, 'status' => 'pending']);
        $nhiaRad = RadiologyRequest::create(['tenant_id' => $tenantId, 'visit_id' => $visitNhia->id, 'patient_id' => $nhiaPat['id'], 'doctor_id' => $userId, 'radiology_test_id' => $radTest->id, 'status' => 'pending', 'billing_type' => 'nhia']);
        $consultPriv = Consultation::create(['tenant_id' => $tenantId, 'visit_id' => $visitPriv->id, 'patient_id' => $privPat['id'], 'doctor_id' => $userId, 'status' => 'completed']);
        $privRx = Prescription::create(['tenant_id' => $tenantId, 'consultation_id' => $consultPriv->id, 'visit_id' => $visitPriv->id, 'patient_id' => $privPat['id'], 'doctor_id' => $userId, 'status' => 'active', 'billing_type' => 'private']);

        // Cash Lab is BLOCKED before payment (422)
        $this->putJson("/api/lab/requests/{$cashLab->id}/status", ['status' => 'in_progress'], $headers)->assertStatus(422);

        // Confirm Cash payment -> Lab UNLOCKED (200)
        $this->postJson("/api/lab/requests/{$cashLab->id}/confirm-clearance", ['billing_type' => 'cash'], $headers)->assertStatus(200);
        $this->putJson("/api/lab/requests/{$cashLab->id}/status", ['status' => 'in_progress'], $headers)->assertStatus(200);

        // NHIA Radiology is BLOCKED without PA Code (422)
        $this->putJson("/api/radiology/requests/{$nhiaRad->id}/status", ['status' => 'in_progress'], $headers)->assertStatus(422);

        // Confirming NHIA without PA code fails (422)
        $this->postJson("/api/radiology/requests/{$nhiaRad->id}/confirm-clearance", ['billing_type' => 'nhia'], $headers)->assertStatus(422);

        // Confirming NHIA WITH PA code -> Radiology UNLOCKED (200)
        $this->postJson("/api/radiology/requests/{$nhiaRad->id}/confirm-clearance", ['billing_type' => 'nhia', 'pa_code' => 'PA-NHIA-2026-991'], $headers)->assertStatus(200);
        $this->putJson("/api/radiology/requests/{$nhiaRad->id}/status", ['status' => 'in_progress'], $headers)->assertStatus(200);

        // Private patient Prescription is EXEMPT -> dispenses immediately (200)
        $this->postJson("/api/prescriptions/{$privRx->id}/dispense", [], $headers)->assertStatus(200);

        // Admission Gating (Cash deposit / NHIA PA Code / Discharge bill check)
        $ward = Ward::create(['tenant_id' => $tenantId, 'name' => 'General Ward', 'code' => 'GW-01', 'type' => 'general']);
        $room = Room::create(['tenant_id' => $tenantId, 'ward_id' => $ward->id, 'code' => 'RM-101', 'room_number' => '101', 'type' => 'shared']);
        $bed1 = Bed::create(['tenant_id' => $tenantId, 'ward_id' => $ward->id, 'room_id' => $room->id, 'code' => 'BED-01', 'bed_number' => 'B1', 'status' => 'available']);
        $bed2 = Bed::create(['tenant_id' => $tenantId, 'ward_id' => $ward->id, 'room_id' => $room->id, 'code' => 'BED-02', 'bed_number' => 'B2', 'status' => 'available']);

        // Cash patient WITHOUT payment_confirmed or paid invoice is BLOCKED (422)
        $this->postJson('/api/admissions', [
            'patient_id' => $cashPat['id'],
            'bed_id' => $bed1->id,
            'billing_type' => 'cash',
            'payment_confirmed' => false,
        ], $headers)->assertStatus(422);

        // NHIA patient WITHOUT PA code is BLOCKED (422)
        $this->postJson('/api/admissions', [
            'patient_id' => $nhiaPat['id'],
            'bed_id' => $bed1->id,
            'billing_type' => 'nhia',
        ], $headers)->assertStatus(422);

        // NHIA patient WITH PA code is ADMITTED (201) and can be discharged cleanly
        $nhiaAdm = $this->postJson('/api/admissions', [
            'patient_id' => $nhiaPat['id'],
            'bed_id' => $bed1->id,
            'billing_type' => 'nhia',
            'pa_code' => 'PA-ADM-2026',
        ], $headers)->assertStatus(201);
        $this->postJson('/api/admissions/' . $nhiaAdm->json('data.id') . '/discharge', [], $headers)->assertStatus(200);

        // Cash patient WITH confirmed deposit is ADMITTED (201), but BLOCKED at discharge if an unpaid invoice exists!
        $cashAdm = $this->postJson('/api/admissions', [
            'patient_id' => $cashPat['id'],
            'bed_id' => $bed2->id,
            'billing_type' => 'cash',
            'payment_confirmed' => true,
        ], $headers)->assertStatus(201);

        $inv = Invoice::create([
            'tenant_id' => $tenantId,
            'visit_id' => $cashAdm->json('data.visit_id'),
            'patient_id' => $cashPat['id'],
            'invoice_number' => 'INV-ADM-1',
            'total' => 25000,
            'payment_status' => 'pending',
        ]);
        $this->postJson('/api/admissions/' . $cashAdm->json('data.id') . '/discharge', [], $headers)->assertStatus(422);

        // Once invoice is settled, discharge SUCCEEDS (200)
        $inv->update(['payment_status' => 'paid']);
        $this->postJson('/api/admissions/' . $cashAdm->json('data.id') . '/discharge', [], $headers)->assertStatus(200);
    }
}
