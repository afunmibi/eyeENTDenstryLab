<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    public function run(): void
    {
        $departments = [
            ['name' => 'Laboratory', 'slug' => 'laboratory'],
            ['name' => 'ENT', 'slug' => 'ent'],
            ['name' => 'Dental', 'slug' => 'dental'],
            ['name' => 'Eye / Optometry', 'slug' => 'eye'],
            ['name' => 'Physiotherapy', 'slug' => 'physiotherapy'],
            ['name' => 'Psychiatry', 'slug' => 'psychiatry'],
            ['name' => 'Pharmacy', 'slug' => 'pharmacy'],
            ['name' => 'Radiotherapy', 'slug' => 'radiotherapy'],
            ['name' => 'Radiology', 'slug' => 'radiology'],
            ['name' => 'Cardiology', 'slug' => 'cardiology'],
            ['name' => 'Emergency', 'slug' => 'emergency'],
            ['name' => 'General Medicine', 'slug' => 'general-medicine'],
        ];

        foreach ($departments as $department) {
            Department::create($department);
        }
    }
}
