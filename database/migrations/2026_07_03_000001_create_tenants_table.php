<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->text('address')->nullable();
            $table->string('plan')->default('free')->comment('free,starter,pro,enterprise');
            $table->string('status')->default('trial')->comment('trial,active,suspended');
            $table->timestamp('trial_ends_at')->nullable();
            $table->unsignedInteger('max_users')->default(5);
            $table->unsignedInteger('max_patients')->default(250);
            $table->json('settings')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};
