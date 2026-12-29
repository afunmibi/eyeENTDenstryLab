<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            TenantSeeder::class,
            DepartmentSeeder::class,
            UserSeeder::class,
            LabTestSeeder::class,
            RadiologyTestSeeder::class,
            DrugSeeder::class,
        ]);

        \App\Support\TenantContext::clear();
    }
}
