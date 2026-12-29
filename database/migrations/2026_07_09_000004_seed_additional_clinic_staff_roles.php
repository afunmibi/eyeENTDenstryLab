<?php

use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $extraRoles = [
            ['name' => 'Front Desk Officer', 'slug' => 'desk-officer'],
            ['name' => 'Cashier', 'slug' => 'cashier'],
            ['name' => 'Accountant / Finance', 'slug' => 'accountant'],
        ];

        foreach ($extraRoles as $r) {
            $existing = Role::where('slug', $r['slug'])->first();
            if ($existing) {
                $existing->update(['name' => $r['name']]);
            } else {
                Role::create($r);
            }
        }
    }

    public function down(): void
    {
        Role::whereIn('slug', ['desk-officer', 'cashier'])->delete();
    }
};
