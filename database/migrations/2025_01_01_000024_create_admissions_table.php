<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admissions', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('visit_id')->constrained('visits')->onDelete('cascade');
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->foreignId('bed_id')->constrained('beds')->onDelete('cascade');
            $table->foreignId('room_id')->nullable()->constrained('rooms')->nullOnDelete();
            $table->foreignId('admitting_doctor_id')->constrained('users')->onDelete('cascade');
            $table->dateTime('admitted_at');
            $table->date('expected_discharge_date')->nullable();
            $table->dateTime('discharged_at')->nullable();
            $table->string('status')->default('admitted')->comment('admitted,discharged');
            $table->text('reason')->nullable();
            $table->text('diagnosis')->nullable();
            $table->text('discharge_notes')->nullable();
            $table->date('follow_up_date')->nullable();
            $table->text('treatment_summary')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admissions');
    }
};
