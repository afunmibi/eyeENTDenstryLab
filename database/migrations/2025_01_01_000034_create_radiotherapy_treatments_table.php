<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('radiotherapy_treatments', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('consultation_id')->constrained('consultations')->onDelete('cascade');
            $table->foreignId('patient_id')->constrained('patients')->onDelete('cascade');
            $table->foreignId('oncologist_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('visit_id')->constrained('visits')->onDelete('cascade');
            $table->text('diagnosis')->nullable();
            $table->string('tumor_site')->nullable();
            $table->text('histology')->nullable();
            $table->string('stage')->nullable();
            $table->string('treatment_intent')->default('curative')->comment('curative,palliative');
            $table->string('total_dose')->nullable();
            $table->integer('fractions')->nullable();
            $table->string('dose_per_fraction')->nullable();
            $table->text('treatment_plan')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('radiotherapy_treatments');
    }
};
