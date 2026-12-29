<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('drugs', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->string('name');
            $table->string('generic_name')->nullable();
            $table->string('brand_name')->nullable();
            $table->string('code')->unique();
            $table->foreignId('drug_category_id')->nullable()->constrained('drug_categories')->nullOnDelete();
            $table->text('description')->nullable();
            $table->string('form')->nullable()->comment('tablet,capsule,syrup,injection,cream');
            $table->string('strength')->nullable()->comment('e.g. 500mg, 250mg/5ml');
            $table->decimal('cost_price', 10, 2)->default(0);
            $table->decimal('selling_price', 10, 2)->default(0);
            $table->integer('current_stock')->default(0);
            $table->integer('minimum_stock')->default(10);
            $table->string('unit')->nullable()->comment('tablet,ml,vial');
            $table->string('batch_number')->nullable();
            $table->date('expiry_date')->nullable();
            $table->boolean('requires_prescription')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('drugs');
    }
};
