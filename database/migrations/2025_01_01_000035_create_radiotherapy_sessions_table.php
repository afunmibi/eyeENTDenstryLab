<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('radiotherapy_sessions', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('radiotherapy_treatment_id')->constrained('radiotherapy_treatments')->onDelete('cascade');
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->integer('session_number');
            $table->date('date');
            $table->string('dose_delivered')->nullable();
            $table->string('status')->default('scheduled')->comment('scheduled,completed,missed,cancelled');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('radiotherapy_sessions');
    }
};
