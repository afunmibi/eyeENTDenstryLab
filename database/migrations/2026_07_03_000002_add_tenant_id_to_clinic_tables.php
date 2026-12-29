<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $clinicTables = [
        'branches',
        'departments',
        'patients',
        'visits',
        'triage_records',
        'consultations',
        'diagnoses',
        'lab_tests',
        'lab_requests',
        'lab_results',
        'radiology_tests',
        'radiology_requests',
        'radiology_results',
        'drug_categories',
        'drugs',
        'drug_stocks',
        'prescriptions',
        'prescription_items',
        'appointments',
        'wards',
        'rooms',
        'beds',
        'admissions',
        'invoices',
        'invoice_items',
        'payments',
        'eye_exams',
        'ent_exams',
        'dental_exams',
        'physiotherapy_exams',
        'psychiatry_exams',
        'cardiology_exams',
        'radiotherapy_treatments',
        'radiotherapy_sessions',
        'notifications',
        'audit_logs',
        'settings',
        'department_queues',
    ];

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('tenant_id')->nullable()->after('id')->constrained('tenants')->cascadeOnDelete();
            $table->boolean('is_super_admin')->default(false)->after('is_active');
            $table->index('tenant_id');
        });

        foreach ($this->clinicTables as $tableName) {
            if (Schema::hasTable($tableName) && !Schema::hasColumn($tableName, 'tenant_id')) {
                Schema::table($tableName, function (Blueprint $table) {
                    $table->foreignId('tenant_id')->nullable()->after('id')->constrained('tenants')->cascadeOnDelete();
                    $table->index('tenant_id');
                });
            }
        }

        // Convert global unique constraints on per-tenant slugs/keys into tenant-scoped uniques
        Schema::table('branches', function (Blueprint $table) {
            $table->dropUnique('branches_slug_unique');
            $table->unique(['tenant_id', 'slug'], 'branches_tenant_slug_unique');
        });

        Schema::table('departments', function (Blueprint $table) {
            $table->dropUnique('departments_slug_unique');
            $table->unique(['tenant_id', 'slug'], 'departments_tenant_slug_unique');
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->dropUnique('settings_key_unique');
            $table->unique(['tenant_id', 'key'], 'settings_tenant_key_unique');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropUnique('settings_tenant_key_unique');
            $table->unique('key', 'settings_key_unique');
        });

        Schema::table('departments', function (Blueprint $table) {
            $table->dropUnique('departments_tenant_slug_unique');
            $table->unique('slug', 'departments_slug_unique');
        });

        Schema::table('branches', function (Blueprint $table) {
            $table->dropUnique('branches_tenant_slug_unique');
            $table->unique('slug', 'branches_slug_unique');
        });

        foreach (array_reverse($this->clinicTables) as $tableName) {
            if (Schema::hasTable($tableName) && Schema::hasColumn($tableName, 'tenant_id')) {
                Schema::table($tableName, function (Blueprint $table) {
                    $table->dropConstrainedForeignId('tenant_id');
                });
            }
        }

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('is_super_admin');
            $table->dropConstrainedForeignId('tenant_id');
        });
    }
};
