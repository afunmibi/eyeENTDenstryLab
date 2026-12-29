<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'specialties')) {
                $table->json('specialties')->nullable()->after('specialty');
            }
        });

        // Backfill existing tenants with their current singular specialty
        DB::table('tenants')
            ->whereNull('specialties')
            ->get(['id', 'specialty'])
            ->each(function ($row) {
                DB::table('tenants')
                    ->where('id', $row->id)
                    ->update(['specialties' => json_encode([$row->specialty ?: 'all'])]);
            });

        Schema::table('subscription_payments', function (Blueprint $table) {
            if (!Schema::hasColumn('subscription_payments', 'selected_specialties')) {
                $table->json('selected_specialties')->nullable()->after('plan_key');
            }
        });
    }

    public function down(): void
    {
        Schema::table('subscription_payments', function (Blueprint $table) {
            if (Schema::hasColumn('subscription_payments', 'selected_specialties')) {
                $table->dropColumn('selected_specialties');
            }
        });

        Schema::table('tenants', function (Blueprint $table) {
            if (Schema::hasColumn('tenants', 'specialties')) {
                $table->dropColumn('specialties');
            }
        });
    }
};
