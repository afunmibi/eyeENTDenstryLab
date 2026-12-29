<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'custom_prices')) {
                $table->json('custom_prices')->nullable()->after('billing_cycle');
            }
        });

        if (!Schema::hasTable('bank_accounts')) {
            Schema::create('bank_accounts', function (Blueprint $table) {
                $table->bigIncrements('id');
                $table->foreignId('tenant_id')->nullable()->constrained('tenants')->cascadeOnDelete();
                $table->string('bank_name');
                $table->string('account_name');
                $table->string('account_number', 50);
                $table->string('account_type', 50)->nullable();
                $table->string('sort_code', 50)->nullable();
                $table->text('instructions')->nullable();
                $table->boolean('is_default')->default(false);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->index(['tenant_id', 'is_active']);
            });
        }

        Schema::table('subscription_payments', function (Blueprint $table) {
            if (!Schema::hasColumn('subscription_payments', 'bank_account_id')) {
                $table->foreignId('bank_account_id')->nullable()->after('tenant_id')->constrained('bank_accounts')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('subscription_payments', function (Blueprint $table) {
            if (Schema::hasColumn('subscription_payments', 'bank_account_id')) {
                $table->dropConstrainedForeignId('bank_account_id');
            }
        });

        Schema::dropIfExists('bank_accounts');

        Schema::table('tenants', function (Blueprint $table) {
            if (Schema::hasColumn('tenants', 'custom_prices')) {
                $table->dropColumn('custom_prices');
            }
        });
    }
};
