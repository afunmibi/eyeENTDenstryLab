<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dental_charts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('dentist_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('tooth_number', 10); // FDI e.g. 18..11, 21..28, 48..41, 31..38
            $table->string('condition')->default('healthy'); // healthy, caries, filled, crown, root_canal, missing, implant, extraction_needed, fractured
            $table->string('surface')->nullable(); // M, O, D, B, L
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['tenant_id', 'patient_id', 'tooth_number'], 'dental_charts_tenant_patient_tooth_unique');
        });

        Schema::create('dental_treatment_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('dentist_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title');
            $table->string('status')->default('proposed'); // proposed, approved, in_progress, completed, cancelled
            $table->decimal('total_cost', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'patient_id']);
        });

        Schema::create('dental_treatment_plan_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('treatment_plan_id')->constrained('dental_treatment_plans')->cascadeOnDelete();
            $table->string('tooth_number', 10)->nullable();
            $table->string('procedure_name');
            $table->decimal('cost', 12, 2)->default(0);
            $table->string('status')->default('pending'); // pending, completed
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('dental_lab_cases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('dentist_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('case_number');
            $table->string('lab_name');
            $table->string('case_type'); // Crown, Bridge, Denture, Veneer, Aligner, Retainer, Implant Abutment
            $table->string('tooth_numbers')->nullable();
            $table->string('shade')->nullable();
            $table->date('sent_date')->nullable();
            $table->date('due_date')->nullable();
            $table->decimal('cost', 12, 2)->default(0);
            $table->string('status')->default('pending'); // pending, sent, received, fitted, cancelled
            $table->text('instructions')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dental_lab_cases');
        Schema::dropIfExists('dental_treatment_plan_items');
        Schema::dropIfExists('dental_treatment_plans');
        Schema::dropIfExists('dental_charts');
    }
};
