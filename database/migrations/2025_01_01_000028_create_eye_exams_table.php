<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('eye_exams', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('consultation_id')->constrained('consultations')->onDelete('cascade');
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->foreignId('doctor_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('visit_id')->constrained('visits')->onDelete('cascade');
            $table->string('visual_acuity_right')->nullable();
            $table->string('visual_acuity_left')->nullable();
            $table->string('intraocular_pressure_right')->nullable();
            $table->string('intraocular_pressure_left')->nullable();
            $table->string('refraction_right')->nullable();
            $table->string('refraction_left')->nullable();
            $table->text('slit_lamp_findings')->nullable();
            $table->text('fundoscopy_findings')->nullable();
            $table->text('diagnosis')->nullable();
            $table->text('treatment_plan')->nullable();
            $table->text('spectacle_prescription')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('eye_exams');
    }
};
