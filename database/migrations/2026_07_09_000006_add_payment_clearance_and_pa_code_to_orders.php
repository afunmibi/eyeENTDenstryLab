<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['lab_requests', 'radiology_requests', 'prescriptions'] as $tbl) {
            Schema::table($tbl, function (Blueprint $table) {
                $table->string('billing_type', 20)->default('cash')->after('status'); // cash, nhia, hmo, private, corporate, staff
                $table->string('payment_clearance', 30)->default('unpaid')->after('billing_type'); // unpaid, paid, hmo_cleared, private_exempt
                $table->string('pa_code', 100)->nullable()->after('payment_clearance');
                $table->timestamp('pa_code_verified_at')->nullable()->after('pa_code');
                $table->timestamp('payment_confirmed_at')->nullable()->after('pa_code_verified_at');
                $table->foreignId('payment_confirmed_by')->nullable()->after('payment_confirmed_at')->constrained('users')->nullOnDelete();
                $table->foreignId('invoice_id')->nullable()->after('payment_confirmed_by')->constrained('invoices')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        foreach (['lab_requests', 'radiology_requests', 'prescriptions'] as $tbl) {
            Schema::table($tbl, function (Blueprint $table) {
                $table->dropConstrainedForeignId('invoice_id');
                $table->dropConstrainedForeignId('payment_confirmed_by');
                $table->dropColumn([
                    'billing_type',
                    'payment_clearance',
                    'pa_code',
                    'pa_code_verified_at',
                    'payment_confirmed_at',
                ]);
            });
        }
    }
};
