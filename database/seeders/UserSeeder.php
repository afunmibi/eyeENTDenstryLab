<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        // Platform Super Admin (unscoped)
        User::withoutEvents(function () {
            User::create([
                'tenant_id' => null,
                'name' => 'Super Admin',
                'email' => 'superadmin@hms.local',
                'password' => Hash::make('password'),
                'role_id' => 1,
                'is_active' => true,
                'is_super_admin' => true,
            ]);
        });

        User::create([
            'name' => 'Admin',
            'email' => 'admin@hms.local',
            'password' => Hash::make('password'),
            'role_id' => 1,
        ]);

        User::create([
            'name' => 'Dr. Smith',
            'email' => 'doctor@hms.local',
            'password' => Hash::make('password'),
            'role_id' => 2,
        ]);

        User::create([
            'name' => 'Nurse Jane',
            'email' => 'nurse@hms.local',
            'password' => Hash::make('password'),
            'role_id' => 3,
        ]);

        User::create([
            'name' => 'Lab Tech Mike',
            'email' => 'lab@hms.local',
            'password' => Hash::make('password'),
            'role_id' => 4,
        ]);

        User::create([
            'name' => 'Pharmacist Sarah',
            'email' => 'pharmacy@hms.local',
            'password' => Hash::make('password'),
            'role_id' => 6,
        ]);
    }
}
