<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\SaasRegistrationController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\BankAccountController;
use App\Http\Controllers\Api\ServicePriceController;
use App\Http\Controllers\Api\SuperAdmin\BankAccountController as SuperAdminBankAccountController;
use App\Http\Controllers\Api\SuperAdmin\GlobalSettingsController as SuperAdminGlobalSettingsController;
use App\Http\Controllers\Api\SuperAdmin\PaymentController as SuperAdminPaymentController;
use App\Http\Controllers\Api\SuperAdmin\PricingController as SuperAdminPricingController;
use App\Http\Controllers\Api\SuperAdmin\TenantController as SuperAdminTenantController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\VisitController;
use App\Http\Controllers\Api\TriageController;
use App\Http\Controllers\Api\ConsultationController;
use App\Http\Controllers\Api\LabController;
use App\Http\Controllers\Api\RadiologyController;
use App\Http\Controllers\Api\PharmacyController;
use App\Http\Controllers\Api\PharmacyPurchaseController;
use App\Http\Controllers\Api\PharmacySaleController;
use App\Http\Controllers\Api\PharmacySupplierController;
use App\Http\Controllers\Api\DrugCategoryController;
use App\Http\Controllers\Api\PrescriptionController;
use App\Http\Controllers\Api\AppointmentController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\HmoController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DepartmentQueueController;
use App\Http\Controllers\Api\EyeExamController;
use App\Http\Controllers\Api\OpticalPrescriptionController;
use App\Http\Controllers\Api\EyeSurgeryController;
use App\Http\Controllers\Api\DoctorAvailabilityController;
use App\Http\Controllers\Api\StaffMessageController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\EntExamController;
use App\Http\Controllers\Api\DentalExamController;
use App\Http\Controllers\Api\DentalChartController;
use App\Http\Controllers\Api\DentalTreatmentPlanController;
use App\Http\Controllers\Api\DentalLabCaseController;
use App\Http\Controllers\Api\PhysiotherapyExamController;
use App\Http\Controllers\Api\PsychiatryExamController;
use App\Http\Controllers\Api\CardiologyExamController;
use App\Http\Controllers\Api\RadiotherapyController;
use App\Http\Controllers\Api\AdmissionController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SettingsController;

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:3,60');
Route::post('/saas/register', [SaasRegistrationController::class, 'register'])->middleware('throttle:10,60');
Route::get('/health', function() { return response()->json(['status' => 'ok']); });

// Super Admin Platform Management Routes
Route::prefix('super-admin')->middleware(['auth:sanctum', 'super_admin'])->group(function () {
    Route::get('/overview', [SuperAdminTenantController::class, 'overview']);
    Route::get('/tenants', [SuperAdminTenantController::class, 'index']);
    Route::post('/tenants', [SuperAdminTenantController::class, 'store']);
    Route::get('/tenants/{id}', [SuperAdminTenantController::class, 'show']);
    Route::put('/tenants/{id}', [SuperAdminTenantController::class, 'update']);
    Route::post('/tenants/{id}/suspend', [SuperAdminTenantController::class, 'suspend']);
    Route::post('/tenants/{id}/activate', [SuperAdminTenantController::class, 'activate']);
    Route::delete('/tenants/{id}', [SuperAdminTenantController::class, 'destroy']);
    Route::get('/payments/summary', [SuperAdminPaymentController::class, 'summary']);
    Route::get('/payments', [SuperAdminPaymentController::class, 'index']);
    Route::post('/payments', [SuperAdminPaymentController::class, 'store']);
    Route::post('/payments/{id}/approve', [SuperAdminPaymentController::class, 'approve']);
    Route::post('/payments/{id}/reject', [SuperAdminPaymentController::class, 'reject']);
    Route::get('/pricing', [SuperAdminPricingController::class, 'show']);
    Route::put('/pricing', [SuperAdminPricingController::class, 'update']);
    Route::get('/banks', [SuperAdminBankAccountController::class, 'index']);
    Route::post('/banks', [SuperAdminBankAccountController::class, 'store']);
    Route::put('/banks/{id}', [SuperAdminBankAccountController::class, 'update']);
    Route::delete('/banks/{id}', [SuperAdminBankAccountController::class, 'destroy']);
    Route::get('/settings', [SuperAdminGlobalSettingsController::class, 'index']);
    Route::put('/settings', [SuperAdminGlobalSettingsController::class, 'update']);
});

// Subscription billing (stays reachable when the trial/subscription has expired)
Route::prefix('subscription')->middleware(['auth:sanctum', 'tenant:lenient'])->group(function () {
    Route::get('/', [SubscriptionController::class, 'show']);
    Route::post('/payments', [SubscriptionController::class, 'submitPayment']);
});

Route::get('/pricing', function (\Illuminate\Http\Request $request) {
    $specParam = $request->query('specialties') ?? $request->query('specialty');
    return response()->json([
        'success' => true,
        'data' => [
            'plans' => SubscriptionController::plans($specParam),
            'bundle_discount_percent' => \App\Support\SubscriptionConfig::bundleDiscountPercent(),
            'trial_days' => \App\Support\SubscriptionConfig::trialDays(),
            'currency' => \App\Support\SubscriptionConfig::currency(),
        ],
    ]);
});

Route::middleware(['auth:sanctum', 'tenant:lenient'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
});

Route::middleware(['auth:sanctum', 'tenant'])->group(function () {
    // Auth
    Route::put('/profile', [AuthController::class, 'updateProfile']);

    // General Hospital Admin Dashboard (only 'all' / admin)
    Route::get('/dashboard/overview', [DashboardController::class, 'overview'])->middleware('specialty:general_dashboard');

    // Shared Clinic Operations (scoped by tenant_id)
    Route::get('/patients/search', [PatientController::class, 'search']);
    Route::apiResource('patients', PatientController::class);

    // Service & Tariff Prices (adjustable per clinic)
    Route::get('/service-prices', [ServicePriceController::class, 'index']);
    Route::middleware('specialty:service_prices')->group(function () {
        Route::post('/service-prices', [ServicePriceController::class, 'store']);
        Route::get('/service-prices/{service_price}', [ServicePriceController::class, 'show']);
        Route::put('/service-prices/{service_price}', [ServicePriceController::class, 'update']);
        Route::delete('/service-prices/{service_price}', [ServicePriceController::class, 'destroy']);
    });

    // Billing
    Route::middleware('specialty:billing')->group(function () {
        Route::get('/billing/invoices', [BillingController::class, 'index']);
        Route::post('/billing/invoices', [BillingController::class, 'store']);
        Route::get('/billing/invoices/{id}', [BillingController::class, 'show']);
        Route::post('/billing/invoices/{id}/items', [BillingController::class, 'addItem']);
        Route::post('/billing/invoices/{id}/payments', [BillingController::class, 'recordPayment']);
        Route::get('/billing/transactions', [BillingController::class, 'transactions']);
        Route::get('/billing/report', [BillingController::class, 'getInvoiceReport']);

        // NHIA & HMO Management
        Route::get('/hmo/summary', [HmoController::class, 'summary']);
        Route::get('/hmo/providers', [HmoController::class, 'providers']);
        Route::post('/hmo/providers', [HmoController::class, 'storeProvider']);
        Route::post('/hmo/providers/seed-defaults', [HmoController::class, 'seedDefaults']);
        Route::put('/hmo/providers/{id}', [HmoController::class, 'updateProvider']);
        Route::delete('/hmo/providers/{id}', [HmoController::class, 'destroyProvider']);
        Route::get('/hmo/enrollments', [HmoController::class, 'enrollments']);
        Route::post('/hmo/enrollments', [HmoController::class, 'storeEnrollment']);
        Route::delete('/hmo/enrollments/{id}', [HmoController::class, 'destroyEnrollment']);
        Route::get('/hmo/claims', [HmoController::class, 'claims']);
        Route::post('/hmo/claims', [HmoController::class, 'storeClaim']);
        Route::put('/hmo/claims/{id}/status', [HmoController::class, 'updateClaimStatus']);
    });

    // Internal Staff Messaging & Audit Logs
    Route::get('/messages', [StaffMessageController::class, 'index']);
    Route::post('/messages', [StaffMessageController::class, 'store']);
    Route::put('/messages/{id}/read', [StaffMessageController::class, 'markRead']);
    Route::get('/audit-logs', [AuditLogController::class, 'index'])->middleware('specialty:audit');

    // Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::put('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::put('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);

    // User Management (read allowed for clinic staff dropdowns; write restricted to Clinic Admin)
    Route::get('/users', [UserController::class, 'index']);
    Route::get('/roles', [RoleController::class, 'index']);
    Route::middleware('specialty:users')->group(function () {
        Route::post('/users', [UserController::class, 'store']);
        Route::get('/users/{user}', [UserController::class, 'show']);
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::delete('/users/{user}', [UserController::class, 'destroy']);
        Route::post('/roles', [RoleController::class, 'store']);
        Route::put('/roles/{role}', [RoleController::class, 'update']);
        Route::delete('/roles/{role}', [RoleController::class, 'destroy']);
    });

    // Shared Reports
    Route::middleware('specialty:reports')->group(function () {
        Route::get('/reports/revenue', [ReportController::class, 'revenueReport']);
        Route::get('/reports/patients', [ReportController::class, 'patientReport']);
        Route::get('/reports/department', [ReportController::class, 'departmentReport']);
    });

    // Settings (strictly client-specific; write restricted to Clinic Admin)
    Route::get('/settings', [SettingsController::class, 'index']);
    Route::put('/settings', [SettingsController::class, 'update'])->middleware('specialty:settings');

    // Client Clinic Bank Accounts
    Route::get('/banks', [BankAccountController::class, 'index']);
    Route::post('/banks', [BankAccountController::class, 'store']);
    Route::put('/banks/{id}', [BankAccountController::class, 'update']);
    Route::delete('/banks/{id}', [BankAccountController::class, 'destroy']);

    // Clinical Core (Doctor / Specialty Clinics / Admin)
    Route::middleware('specialty:clinical_core')->group(function () {
        Route::get('/dashboard/doctor', [DashboardController::class, 'doctorDashboard']);
        Route::apiResource('visits', VisitController::class);
        Route::get('/triage/summary', [TriageController::class, 'summary']);
        Route::get('/triage', [TriageController::class, 'index']);
        Route::post('/triage', [TriageController::class, 'store']);
        Route::put('/triage/{id}', [TriageController::class, 'update']);
        Route::apiResource('consultations', ConsultationController::class);
        Route::get('/appointments/by-doctor/{doctorId}', [AppointmentController::class, 'getByDoctor']);
        Route::get('/appointments/by-date/{date}', [AppointmentController::class, 'getByDate']);
        Route::apiResource('appointments', AppointmentController::class);
        Route::get('/doctor-availabilities', [DoctorAvailabilityController::class, 'index']);
        Route::post('/doctor-availabilities', [DoctorAvailabilityController::class, 'store']);
        Route::delete('/doctor-availabilities/{id}', [DoctorAvailabilityController::class, 'destroy']);
        Route::get('/queues', [DepartmentQueueController::class, 'index']);
        Route::post('/queues', [DepartmentQueueController::class, 'store']);
        Route::post('/queues/{id}/call', [DepartmentQueueController::class, 'callPatient']);
        Route::post('/queues/{id}/start', [DepartmentQueueController::class, 'startPatient']);
        Route::post('/queues/{id}/complete', [DepartmentQueueController::class, 'completePatient']);
        Route::post('/queues/{id}/skip', [DepartmentQueueController::class, 'skipPatient']);
        Route::get('/admissions/available-beds', [AdmissionController::class, 'availableBeds']);
        Route::apiResource('admissions', AdmissionController::class);
        Route::post('/admissions/{id}/confirm-clearance', [AdmissionController::class, 'confirmClearance']);
        Route::post('/admissions/{id}/discharge', [AdmissionController::class, 'discharge']);
    });

    // Laboratory
    Route::middleware('specialty:laboratory')->group(function () {
        Route::get('/dashboard/lab', [DashboardController::class, 'labDashboard']);
        Route::get('/lab/tests', [LabController::class, 'index']);
        Route::post('/lab/tests', [LabController::class, 'storeTest']);
        Route::put('/lab/tests/{id}', [LabController::class, 'updateTest']);
        Route::delete('/lab/tests/{id}', [LabController::class, 'destroyTest']);
        Route::get('/lab/requests', [LabController::class, 'requests']);
        Route::post('/lab/requests', [LabController::class, 'storeRequest']);
        Route::get('/lab/requests/{id}', [LabController::class, 'showRequest']);
        Route::post('/lab/requests/{id}/confirm-clearance', [LabController::class, 'confirmClearance']);
        Route::put('/lab/requests/{id}/status', [LabController::class, 'updateStatus']);
        Route::patch('/lab/requests/{id}/status', [LabController::class, 'updateStatus']);
        Route::post('/lab/requests/{id}/result', [LabController::class, 'uploadResult']);
        Route::get('/reports/lab', [ReportController::class, 'labReport']);
    });

    // Radiology
    Route::middleware('specialty:radiology')->group(function () {
        Route::get('/radiology/tests', [RadiologyController::class, 'index']);
        Route::post('/radiology/tests', [RadiologyController::class, 'storeTest']);
        Route::put('/radiology/tests/{id}', [RadiologyController::class, 'updateTest']);
        Route::delete('/radiology/tests/{id}', [RadiologyController::class, 'destroyTest']);
        Route::get('/radiology/requests', [RadiologyController::class, 'requests']);
        Route::post('/radiology/requests', [RadiologyController::class, 'storeRequest']);
        Route::get('/radiology/requests/{id}', [RadiologyController::class, 'showRequest']);
        Route::post('/radiology/requests/{id}/confirm-clearance', [RadiologyController::class, 'confirmClearance']);
        Route::put('/radiology/requests/{id}/status', [RadiologyController::class, 'updateStatus']);
        Route::patch('/radiology/requests/{id}/status', [RadiologyController::class, 'updateStatus']);
        Route::post('/radiology/requests/{id}/result', [RadiologyController::class, 'uploadResult']);
    });

    // Pharmacy & Stock Management
    Route::middleware('specialty:pharmacy')->group(function () {
        Route::get('/dashboard/pharmacy', [DashboardController::class, 'pharmacyDashboard']);
        Route::get('/pharmacy/stock-summary', [PharmacyController::class, 'stockSummary']);
        Route::get('/pharmacy/movements', [PharmacyController::class, 'allMovements']);
        Route::get('/pharmacy/drugs', [PharmacyController::class, 'index']);
        Route::post('/pharmacy/drugs', [PharmacyController::class, 'store']);
        Route::put('/pharmacy/drugs/{id}', [PharmacyController::class, 'update']);
        Route::delete('/pharmacy/drugs/{id}', [PharmacyController::class, 'destroy']);
        Route::get('/pharmacy/drugs/low-stock', [PharmacyController::class, 'lowStock']);
        Route::post('/pharmacy/drugs/{id}/stock', [PharmacyController::class, 'stockMovement']);
        Route::get('/pharmacy/drugs/{id}/movements', [PharmacyController::class, 'stockMovements']);
        Route::apiResource('/pharmacy/categories', DrugCategoryController::class)->except(['show']);
        Route::apiResource('/pharmacy/suppliers', PharmacySupplierController::class)->except(['show']);
        Route::get('/pharmacy/purchases', [PharmacyPurchaseController::class, 'index']);
        Route::post('/pharmacy/purchases', [PharmacyPurchaseController::class, 'store']);
        Route::get('/pharmacy/purchases/{id}', [PharmacyPurchaseController::class, 'show']);
        Route::get('/pharmacy/sales/summary', [PharmacySaleController::class, 'summary']);
        Route::get('/pharmacy/sales', [PharmacySaleController::class, 'index']);
        Route::post('/pharmacy/sales', [PharmacySaleController::class, 'store']);
        Route::get('/pharmacy/sales/{id}', [PharmacySaleController::class, 'show']);
        Route::get('/reports/pharmacy', [ReportController::class, 'pharmacyReport']);
    });

    // Prescriptions (Pharmacy, Clinical Specialties, and Admin)
    Route::middleware('specialty:prescriptions')->group(function () {
        Route::apiResource('prescriptions', PrescriptionController::class);
        Route::post('/prescriptions/{id}/confirm-clearance', [PrescriptionController::class, 'confirmClearance']);
        Route::put('/prescriptions/{id}/status', [PrescriptionController::class, 'updateStatus']);
        Route::post('/prescriptions/{id}/dispense', [PrescriptionController::class, 'dispense']);
    });

    // Specialty Examinations
    Route::apiResource('eye-exams', EyeExamController::class)->middleware('specialty:eye');
    Route::middleware('specialty:eye')->group(function () {
        Route::get('/eye/optical-prescriptions', [OpticalPrescriptionController::class, 'index']);
        Route::post('/eye/optical-prescriptions', [OpticalPrescriptionController::class, 'store']);
        Route::put('/eye/optical-prescriptions/{id}/status', [OpticalPrescriptionController::class, 'updateStatus']);
        Route::get('/eye/surgeries', [EyeSurgeryController::class, 'index']);
        Route::post('/eye/surgeries', [EyeSurgeryController::class, 'store']);
        Route::put('/eye/surgeries/{id}/status', [EyeSurgeryController::class, 'updateStatus']);
    });
    Route::apiResource('ent-exams', EntExamController::class)->middleware('specialty:ent');
    Route::apiResource('dental-exams', DentalExamController::class)->middleware('specialty:dental');
    Route::middleware('specialty:dental')->group(function () {
        Route::get('/dental/chart/{patientId}', [DentalChartController::class, 'show']);
        Route::put('/dental/chart/{patientId}/tooth', [DentalChartController::class, 'upsertTooth']);
        Route::get('/dental/treatment-plans', [DentalTreatmentPlanController::class, 'index']);
        Route::post('/dental/treatment-plans', [DentalTreatmentPlanController::class, 'store']);
        Route::put('/dental/treatment-plans/{id}/status', [DentalTreatmentPlanController::class, 'updateStatus']);
        Route::post('/dental/treatment-plans/{planId}/items/{itemId}/toggle', [DentalTreatmentPlanController::class, 'toggleItem']);
        Route::get('/dental/lab-cases', [DentalLabCaseController::class, 'index']);
        Route::post('/dental/lab-cases', [DentalLabCaseController::class, 'store']);
        Route::put('/dental/lab-cases/{id}/status', [DentalLabCaseController::class, 'updateStatus']);
    });
    Route::apiResource('physiotherapy-exams', PhysiotherapyExamController::class)->middleware('specialty:physiotherapy');
    Route::apiResource('psychiatry-exams', PsychiatryExamController::class)->middleware('specialty:psychiatry');
    Route::apiResource('cardiology-exams', CardiologyExamController::class)->middleware('specialty:cardiology');

    // Radiotherapy
    Route::middleware('specialty:radiotherapy')->group(function () {
        Route::get('/radiotherapy/treatments', [RadiotherapyController::class, 'index']);
        Route::post('/radiotherapy/treatments', [RadiotherapyController::class, 'store']);
        Route::get('/radiotherapy/treatments/{id}', [RadiotherapyController::class, 'show']);
        Route::put('/radiotherapy/treatments/{id}', [RadiotherapyController::class, 'update']);
        Route::get('/radiotherapy/treatments/{id}/sessions', [RadiotherapyController::class, 'sessions']);
        Route::post('/radiotherapy/treatments/{id}/sessions', [RadiotherapyController::class, 'storeSession']);
    });
});
