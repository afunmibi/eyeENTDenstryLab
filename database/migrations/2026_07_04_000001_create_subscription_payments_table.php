<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->timestamp('subscription_ends_at')->nullable()->after('trial_ends_at');
            $table->string('billing_cycle')->nullable()->after('plan');
        });

        Schema::create('subscription_payments', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('reference')->unique();
            $table->string('plan_key')->comment('monthly,quarterly,biannual,annual');
            $table->unsignedInteger('months');
            $table->decimal('amount', 12, 2);
            $table->string('currency', 8)->default('NGN');
            $table->string('payer_name')->nullable();
            $table->string('payer_bank')->nullable();
            $table->date('paid_on')->nullable();
            $table->text('note')->nullable();
            $table->string('status')->default('pending')->comment('pending,approved,rejected');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subscription_payments');
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn(['subscription_ends_at', 'billing_cycle']);
        });
    }
};
