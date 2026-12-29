<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lab_results', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('lab_request_id')->constrained('lab_requests')->onDelete('cascade');
            $table->foreignId('technician_id')->constrained('users')->onDelete('cascade');
            $table->text('results')->nullable();
            $table->text('reference_range')->nullable();
            $table->text('interpretation')->nullable();
            $table->string('status')->default('final')->comment('preliminary,final');
            $table->string('attachment')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lab_results');
    }
};
