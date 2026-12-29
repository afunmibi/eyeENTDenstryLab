<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('radiology_results', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('radiology_request_id')->constrained('radiology_requests')->onDelete('cascade');
            $table->foreignId('radiologist_id')->constrained('users')->onDelete('cascade');
            $table->text('findings')->nullable();
            $table->text('impression')->nullable();
            $table->text('conclusion')->nullable();
            $table->text('recommendations')->nullable();
            $table->string('attachment')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('radiology_results');
    }
};
