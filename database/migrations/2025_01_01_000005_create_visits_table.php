<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visits', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
            $table->string('visit_number')->unique();
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained('users')->onDelete('cascade');
            $table->string('visit_type')->comment('outpatient,inpatient,emergency');
            $table->string('status')->default('registered')->comment('registered,triaging,in_treatment,completed,cancelled');
            $table->foreignId('department_id')->nullable()->constrained('departments')->onDelete('cascade');
            $table->dateTime('arrival_time');
            $table->dateTime('triage_time')->nullable();
            $table->dateTime('treatment_time')->nullable();
            $table->dateTime('completed_time')->nullable();
            $table->text('complaint')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visits');
    }
};
