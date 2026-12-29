<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PharmacySuiteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_pharmacy_can_manage_categories_suppliers_purchases_and_pos_sales(): void
    {
        $reg = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Alpha Pharmacy',
            'specialties' => ['pharmacy'],
            'admin_name' => 'Pharm Admin',
            'admin_email' => 'alphapharm@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);

        $headers = ['Authorization' => 'Bearer ' . $reg->json('data.token')];

        // 1. Category
        $cat = $this->postJson('/api/pharmacy/categories', [
            'name' => 'Antibiotics',
            'description' => 'Bacterial infection meds',
        ], $headers)->assertStatus(201);

        // 2. Supplier
        $sup = $this->postJson('/api/pharmacy/suppliers', [
            'name' => 'Emzor Wholesale',
            'phone' => '08030001111',
        ], $headers)->assertStatus(201);
        $supId = $sup->json('data.id');

        // 3. Drug with initial stock 5
        $drug = $this->postJson('/api/pharmacy/drugs', [
            'name' => 'Amoxicillin 500mg',
            'code' => 'AMOX-500',
            'drug_category_id' => $cat->json('data.id'),
            'cost_price' => 1200,
            'selling_price' => 2000,
            'current_stock' => 5,
            'minimum_stock' => 10,
        ], $headers)->assertStatus(201);
        $drugId = $drug->json('data.id');

        // 4. Receive Purchase Order (+20 units -> stock becomes 25)
        $this->postJson('/api/pharmacy/purchases', [
            'supplier_id' => $supId,
            'purchase_date' => now()->toDateString(),
            'items' => [
                ['drug_id' => $drugId, 'quantity' => 20, 'unit_cost' => 1150, 'batch_number' => 'B-101'],
            ],
        ], $headers)->assertStatus(201)
          ->assertJsonPath('data.total', '23000.00');

        // 5. Complete POS Sale (-3 units -> stock becomes 22, total = 6000 - 500 = 5500)
        $this->postJson('/api/pharmacy/sales', [
            'customer_name' => 'Walk-in Buyer',
            'discount' => 500,
            'payment_method' => 'cash',
            'amount_paid' => 6000,
            'items' => [
                ['drug_id' => $drugId, 'quantity' => 3],
            ],
        ], $headers)->assertStatus(201)
          ->assertJsonPath('data.total', '5500.00')
          ->assertJsonPath('data.change_amount', '500.00');

        // 6. Verify summary and updated stock
        $this->getJson('/api/pharmacy/sales/summary', $headers)
            ->assertStatus(200)
            ->assertJsonPath('data.today_sales_count', 1)
            ->assertJsonPath('data.today_revenue', 5500);

        $this->assertDatabaseHas('drugs', [
            'id' => $drugId,
            'current_stock' => 22,
            'batch_number' => 'B-101',
        ]);

        // 7. Dental-only clinic is strictly blocked from Pharmacy POS/Purchases/Suppliers
        $this->app['auth']->forgetGuards();
        $dental = $this->postJson('/api/saas/register', [
            'clinic_name' => 'Dental Only',
            'specialties' => ['dental'],
            'admin_name' => 'Dentist',
            'admin_email' => 'dentalonly@example.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(201);
        $dHeaders = ['Authorization' => 'Bearer ' . $dental->json('data.token')];

        $this->getJson('/api/pharmacy/sales', $dHeaders)->assertStatus(403);
        $this->getJson('/api/pharmacy/purchases', $dHeaders)->assertStatus(403);
        $this->getJson('/api/pharmacy/suppliers', $dHeaders)->assertStatus(403);
        $this->getJson('/api/pharmacy/categories', $dHeaders)->assertStatus(403);
    }
}
