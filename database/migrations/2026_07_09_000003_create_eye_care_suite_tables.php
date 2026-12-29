<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('optical_prescriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('doctor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('prescription_number');
            $table->string('od_sphere', 20)->nullable();
            $table->string('od_cylinder', 20)->nullable();
            $table->string('od_axis', 20)->nullable();
            $table->string('od_add', 20)->nullable();
            $table->string('os_sphere', 20)->nullable();
            $table->string('os_cylinder', 20)->nullable();
            $table->string('os_axis', 20)->nullable();
            $table->string('os_add', 20)->nullable();
            $table->string('pd_distance', 20)->nullable();
            $table->string('pd_near', 20)->nullable();
            $table->string('lens_type')->default('single_vision');
            $table->string('frame_notes')->nullable();
            $table->string('status')->default('prescribed'); // prescribed, ordered, dispensed
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'patient_id']);
        });

        Schema::create('eye_surgeries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('patient_id')->constrained('patients')->cascadeOnDelete();
            $table->foreignId('surgeon_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('surgery_type');
            $table->string('eye_side', 10)->default('OD'); // OD, OS, OU
            $table->dateTime('scheduled_date');
            $table->string('iol_power', 50)->nullable();
            $table->string('anesthesia_type', 100)->nullable();
            $table->decimal('cost', 12, 2)->default(0);
            $table->string('status')->default('scheduled'); // scheduled, in_progress, completed, cancelled
            $table->text('pre_op_notes')->nullable();
            $table->text('post_op_notes')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'scheduled_date']);
        });

        Schema::create('doctor_availabilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('doctor_id')->constrained('users')->cascadeOnDelete();
            $table->string('day_of_week', 15); // monday..sunday
            $table->string('start_time', 10);
            $table->string('end_time', 10);
            $table->integer('slot_minutes')->default(30);
            $table->boolean('is_available')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'doctor_id']);
        });

        Schema::create('staff_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('recipient_id')->constrained('users')->cascadeOnDelete();
            $table->string('subject');
            $table->text('body');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'recipient_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_messages');
        Schema::dropIfExists('doctor_availabilities');
        Schema::dropIfExists('eye_surgeries');
        Schema::dropIfExists('optical_prescriptions');
    }
};
