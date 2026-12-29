<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('psychiatry_exams', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('consultation_id')->constrained('consultations')->onDelete('cascade');
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->foreignId('psychiatrist_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('visit_id')->constrained('visits')->onDelete('cascade');
            $table->text('mental_status_exam')->nullable();
            $table->text('mood_affect')->nullable();
            $table->text('thought_process')->nullable();
            $table->text('cognitive_assessment')->nullable();
            $table->text('risk_assessment')->nullable();
            $table->text('diagnosis')->nullable();
            $table->string('diagnosis_code')->nullable()->comment('ICD/DSM code');
            $table->text('treatment_plan')->nullable();
            $table->text('medication_prescribed')->nullable();
            $table->text('therapy_recommendations')->nullable();
            $table->text('follow_up_plan')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('psychiatry_exams');
    }
};
