<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hmo_providers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('name');
            $table->string('code', 50)->nullable();
            $table->string('scheme_type', 30)->default('private_hmo'); // nhia, private_hmo, state_scheme, corporate
            $table->decimal('coverage_percent', 5, 2)->default(90.00);
            $table->string('contact_person')->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('email')->nullable();
            $table->text('address')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_active']);
        });

        Schema::create('patient_hmo_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('hmo_provider_id')->constrained('hmo_providers')->cascadeOnDelete();
            $table->string('enrollee_id', 100);
            $table->string('plan_name')->nullable();
            $table->string('relationship', 30)->default('principal'); // principal, spouse, child, dependent
            $table->date('valid_from')->nullable();
            $table->date('valid_until')->nullable();
            $table->string('status', 20)->default('active'); // active, suspended, expired
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'patient_id']);
        });

        Schema::create('hmo_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('claim_number', 50);
            $table->foreignId('hmo_provider_id')->constrained('hmo_providers')->cascadeOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('enrollment_id')->nullable()->constrained('patient_hmo_enrollments')->nullOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained('invoices')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('pa_code', 100)->nullable();
            $table->string('diagnosis')->nullable();
            $table->text('service_description');
            $table->date('service_date');
            $table->decimal('total_amount', 12, 2)->default(0);
            $table->decimal('coverage_percent', 5, 2)->default(90.00);
            $table->decimal('hmo_amount', 12, 2)->default(0);
            $table->decimal('copay_amount', 12, 2)->default(0);
            $table->decimal('approved_amount', 12, 2)->nullable();
            $table->string('status', 20)->default('draft'); // draft, submitted, approved, paid, rejected
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hmo_claims');
        Schema::dropIfExists('patient_hmo_enrollments');
        Schema::dropIfExists('hmo_providers');
    }
};
