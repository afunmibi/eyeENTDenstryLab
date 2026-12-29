<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'Admin', 'slug' => 'admin'],
            ['name' => 'Doctor', 'slug' => 'doctor'],
            ['name' => 'Nurse', 'slug' => 'nurse'],
            ['name' => 'Lab Technician', 'slug' => 'lab-technician'],
            ['name' => 'Radiologist', 'slug' => 'radiologist'],
            ['name' => 'Pharmacist', 'slug' => 'pharmacist'],
            ['name' => 'Accountant / Finance', 'slug' => 'accountant'],
            ['name' => 'Receptionist', 'slug' => 'receptionist'],
            ['name' => 'Front Desk Officer', 'slug' => 'desk-officer'],
            ['name' => 'Cashier', 'slug' => 'cashier'],
            ['name' => 'Physiotherapist', 'slug' => 'physiotherapist'],
            ['name' => 'Psychiatrist', 'slug' => 'psychiatrist'],
            ['name' => 'Cardiologist', 'slug' => 'cardiologist'],
            ['name' => 'Oncologist', 'slug' => 'oncologist'],
            ['name' => 'Dentist', 'slug' => 'dentist'],
            ['name' => 'ENT Specialist', 'slug' => 'ent-specialist'],
            ['name' => 'Optometrist', 'slug' => 'optometrist'],
        ];

        foreach ($roles as $role) {
            Role::firstOrCreate(['slug' => $role['slug']], ['name' => $role['name']]);
        }
    }
}
