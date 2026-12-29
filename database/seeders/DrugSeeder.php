<?php

namespace Database\Seeders;

use App\Models\Drug;
use App\Models\DrugCategory;
use Illuminate\Database\Seeder;

class DrugSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Antibiotics', 'slug' => 'antibiotics', 'description' => 'Antibacterial medications'],
            ['name' => 'Analgesics', 'slug' => 'analgesics', 'description' => 'Pain relief medications'],
            ['name' => 'Antihypertensives', 'slug' => 'antihypertensives', 'description' => 'Blood pressure medications'],
            ['name' => 'Antidiabetics', 'slug' => 'antidiabetics', 'description' => 'Diabetes medications'],
            ['name' => 'Antimalarials', 'slug' => 'antimalarials', 'description' => 'Malaria treatment medications'],
            ['name' => 'GI Drugs', 'slug' => 'gi-drugs', 'description' => 'Gastrointestinal medications'],
            ['name' => 'Respiratory Drugs', 'slug' => 'respiratory-drugs', 'description' => 'Respiratory system medications'],
        ];

        foreach ($categories as $cat) {
            DrugCategory::create($cat);
        }

        $cat = DrugCategory::pluck('id', 'slug');

        $drugs = [
            ['name' => 'Amoxicillin 500mg', 'code' => 'AMOX500', 'drug_category_id' => $cat['antibiotics'], 'strength' => '500mg', 'unit' => 'Capsule', 'cost_price' => 30, 'selling_price' => 50, 'current_stock' => 500, 'minimum_stock' => 50, 'form' => 'Capsule'],
            ['name' => 'Amoxiclav 625mg', 'code' => 'AMC625', 'drug_category_id' => $cat['antibiotics'], 'strength' => '625mg', 'unit' => 'Tablet', 'cost_price' => 80, 'selling_price' => 120, 'current_stock' => 300, 'minimum_stock' => 30, 'form' => 'Tablet'],
            ['name' => 'Ciprofloxacin 500mg', 'code' => 'CIP500', 'drug_category_id' => $cat['antibiotics'], 'strength' => '500mg', 'unit' => 'Tablet', 'cost_price' => 50, 'selling_price' => 80, 'current_stock' => 400, 'minimum_stock' => 40, 'form' => 'Tablet'],
            ['name' => 'Metronidazole 400mg', 'code' => 'MET400', 'drug_category_id' => $cat['antibiotics'], 'strength' => '400mg', 'unit' => 'Tablet', 'cost_price' => 20, 'selling_price' => 40, 'current_stock' => 600, 'minimum_stock' => 60, 'form' => 'Tablet'],
            ['name' => 'Azithromycin 500mg', 'code' => 'AZI500', 'drug_category_id' => $cat['antibiotics'], 'strength' => '500mg', 'unit' => 'Tablet', 'cost_price' => 100, 'selling_price' => 150, 'current_stock' => 200, 'minimum_stock' => 20, 'form' => 'Tablet'],
            ['name' => 'Ceftriaxone 1g Injection', 'code' => 'CTX1G', 'drug_category_id' => $cat['antibiotics'], 'strength' => '1g', 'unit' => 'Vial', 'cost_price' => 120, 'selling_price' => 180, 'current_stock' => 100, 'minimum_stock' => 20, 'form' => 'Injection'],
            ['name' => 'Paracetamol 500mg', 'code' => 'PCM500', 'drug_category_id' => $cat['analgesics'], 'strength' => '500mg', 'unit' => 'Tablet', 'cost_price' => 5, 'selling_price' => 10, 'current_stock' => 1000, 'minimum_stock' => 100, 'form' => 'Tablet'],
            ['name' => 'Ibuprofen 400mg', 'code' => 'IBU400', 'drug_category_id' => $cat['analgesics'], 'strength' => '400mg', 'unit' => 'Tablet', 'cost_price' => 15, 'selling_price' => 30, 'current_stock' => 500, 'minimum_stock' => 50, 'form' => 'Tablet'],
            ['name' => 'Diclofenac 50mg', 'code' => 'DIC50', 'drug_category_id' => $cat['analgesics'], 'strength' => '50mg', 'unit' => 'Tablet', 'cost_price' => 12, 'selling_price' => 25, 'current_stock' => 400, 'minimum_stock' => 40, 'form' => 'Tablet'],
            ['name' => 'Amlodipine 5mg', 'code' => 'AML5', 'drug_category_id' => $cat['antihypertensives'], 'strength' => '5mg', 'unit' => 'Tablet', 'cost_price' => 20, 'selling_price' => 35, 'current_stock' => 300, 'minimum_stock' => 30, 'form' => 'Tablet'],
            ['name' => 'Losartan 50mg', 'code' => 'LOS50', 'drug_category_id' => $cat['antihypertensives'], 'strength' => '50mg', 'unit' => 'Tablet', 'cost_price' => 25, 'selling_price' => 45, 'current_stock' => 300, 'minimum_stock' => 30, 'form' => 'Tablet'],
            ['name' => 'Metformin 500mg', 'code' => 'MET500', 'drug_category_id' => $cat['antidiabetics'], 'strength' => '500mg', 'unit' => 'Tablet', 'cost_price' => 12, 'selling_price' => 25, 'current_stock' => 500, 'minimum_stock' => 50, 'form' => 'Tablet'],
            ['name' => 'Artemether/Lumefantrine 20/120mg', 'code' => 'AL20', 'drug_category_id' => $cat['antimalarials'], 'strength' => '20/120mg', 'unit' => 'Tablet', 'cost_price' => 60, 'selling_price' => 100, 'current_stock' => 300, 'minimum_stock' => 30, 'form' => 'Tablet'],
            ['name' => 'Omeprazole 20mg', 'code' => 'OME20', 'drug_category_id' => $cat['gi-drugs'], 'strength' => '20mg', 'unit' => 'Capsule', 'cost_price' => 20, 'selling_price' => 40, 'current_stock' => 500, 'minimum_stock' => 50, 'form' => 'Capsule'],
            ['name' => 'Salbutamol Inhaler 100mcg', 'code' => 'SAL100', 'drug_category_id' => $cat['respiratory-drugs'], 'strength' => '100mcg', 'unit' => 'Inhaler', 'cost_price' => 150, 'selling_price' => 250, 'current_stock' => 50, 'minimum_stock' => 10, 'form' => 'Inhaler'],
            ['name' => 'Prednisolone 5mg', 'code' => 'PRED5', 'drug_category_id' => $cat['respiratory-drugs'], 'strength' => '5mg', 'unit' => 'Tablet', 'cost_price' => 8, 'selling_price' => 15, 'current_stock' => 400, 'minimum_stock' => 40, 'form' => 'Tablet'],
            ['name' => 'Cetirizine 10mg', 'code' => 'CET10', 'drug_category_id' => $cat['respiratory-drugs'], 'strength' => '10mg', 'unit' => 'Tablet', 'cost_price' => 8, 'selling_price' => 15, 'current_stock' => 500, 'minimum_stock' => 50, 'form' => 'Tablet'],
        ];

        foreach ($drugs as $drug) {
            Drug::create($drug);
        }
    }
}
