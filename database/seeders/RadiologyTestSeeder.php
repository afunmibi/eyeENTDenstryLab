<?php

namespace Database\Seeders;

use App\Models\RadiologyTest;
use Illuminate\Database\Seeder;

class RadiologyTestSeeder extends Seeder
{
    public function run(): void
    {
        $tests = [
            ['name' => 'Chest X-Ray', 'code' => 'CXR', 'category' => 'X-Ray', 'price' => 2000, 'turnaround_hours' => 2],
            ['name' => 'Abdominal Ultrasound', 'code' => 'AUS', 'category' => 'Ultrasound', 'price' => 3500, 'turnaround_hours' => 4],
            ['name' => 'Pelvic Ultrasound', 'code' => 'PUS', 'category' => 'Ultrasound', 'price' => 3500, 'turnaround_hours' => 4],
            ['name' => 'CT Brain', 'code' => 'CTB', 'category' => 'CT Scan', 'price' => 15000, 'turnaround_hours' => 24],
            ['name' => 'CT Abdomen', 'code' => 'CTA', 'category' => 'CT Scan', 'price' => 20000, 'turnaround_hours' => 24],
            ['name' => 'MRI Brain', 'code' => 'MRB', 'category' => 'MRI', 'price' => 35000, 'turnaround_hours' => 48],
            ['name' => 'MRI Spine', 'code' => 'MRS', 'category' => 'MRI', 'price' => 30000, 'turnaround_hours' => 48],
            ['name' => 'Mammography', 'code' => 'MAMMO', 'category' => 'X-Ray', 'price' => 5000, 'turnaround_hours' => 4],
            ['name' => 'Bone X-Ray', 'code' => 'BXR', 'category' => 'X-Ray', 'price' => 2000, 'turnaround_hours' => 2],
            ['name' => 'ECG', 'code' => 'ECG', 'category' => 'Cardiology', 'price' => 1000, 'turnaround_hours' => 1],
        ];

        foreach ($tests as $test) {
            RadiologyTest::create($test);
        }
    }
}
