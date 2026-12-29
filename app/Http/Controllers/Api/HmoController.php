<?php

namespace App\Http\Controllers\Api;

use App\Models\HmoClaim;
use App\Models\HmoProvider;
use App\Models\Patient;
use App\Models\PatientHmoEnrollment;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class HmoController extends BaseController
{
    public function summary()
    {
        return $this->sendResponse([
            'active_providers' => HmoProvider::where('is_active', true)->count(),
            'active_enrollees' => PatientHmoEnrollment::where('status', 'active')->count(),
            'total_claimed' => (float) HmoClaim::sum('hmo_amount'),
            'pending_claims_amount' => (float) HmoClaim::whereIn('status', ['draft', 'submitted'])->sum('hmo_amount'),
            'approved_claims_amount' => (float) HmoClaim::where('status', 'approved')->sum('hmo_amount'),
            'paid_claims_amount' => (float) HmoClaim::where('status', 'paid')->sum('hmo_amount'),
            'total_copay' => (float) HmoClaim::sum('copay_amount'),
        ], 'NHIA & HMO summary retrieved');
    }

    // ── Providers ───────────────────────────────────────────────────────────

    public function providers()
    {
        $list = HmoProvider::withCount(['enrollments', 'claims'])->orderBy('name')->get();
        return $this->sendResponse($list, 'HMO/NHIA providers retrieved');
    }

    public function seedDefaults()
    {
        $defaults = [
            ['name' => 'NHIA (National Health Insurance Authority)', 'code' => 'NHIA', 'scheme_type' => 'nhia', 'coverage_percent' => 90],
            ['name' => 'Hygeia HMO', 'code' => 'HYG', 'scheme_type' => 'private_hmo', 'coverage_percent' => 100],
            ['name' => 'Reliance HMO', 'code' => 'REL', 'scheme_type' => 'private_hmo', 'coverage_percent' => 100],
            ['name' => 'AXA Mansard Health', 'code' => 'AXA', 'scheme_type' => 'private_hmo', 'coverage_percent' => 100],
            ['name' => 'Leadway Health HMO', 'code' => 'LDW', 'scheme_type' => 'private_hmo', 'coverage_percent' => 100],
            ['name' => 'Avon Healthcare HMO', 'code' => 'AVN', 'scheme_type' => 'private_hmo', 'coverage_percent' => 100],
            ['name' => 'Redcare HMO', 'code' => 'RED', 'scheme_type' => 'private_hmo', 'coverage_percent' => 90],
            ['name' => 'LASHMA (Ilera Eko)', 'code' => 'LASHMA', 'scheme_type' => 'state_scheme', 'coverage_percent' => 90],
        ];

        $created = 0;
        foreach ($defaults as $d) {
            if (!HmoProvider::where('code', $d['code'])->orWhere('name', $d['name'])->exists()) {
                HmoProvider::create(array_merge($d, ['is_active' => true]));
                $created++;
            }
        }

        return $this->sendResponse(
            HmoProvider::withCount(['enrollments', 'claims'])->orderBy('name')->get(),
            $created > 0 ? "Loaded {$created} standard Nigerian NHIA/HMO schemes" : 'Standard schemes already loaded'
        );
    }

    public function storeProvider(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:50',
            'scheme_type' => 'required|in:nhia,private_hmo,state_scheme,corporate',
            'coverage_percent' => 'required|numeric|min:0|max:100',
            'contact_person' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ]);

        $provider = HmoProvider::create($validated);
        return $this->sendResponse($provider, 'HMO/NHIA provider created', 201);
    }

    public function updateProvider(Request $request, $id)
    {
        $provider = HmoProvider::find($id);
        if (!$provider) return $this->sendError('Provider not found', 404);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => 'nullable|string|max:50',
            'scheme_type' => 'sometimes|in:nhia,private_hmo,state_scheme,corporate',
            'coverage_percent' => 'sometimes|numeric|min:0|max:100',
            'contact_person' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ]);

        $provider->update($validated);
        return $this->sendResponse($provider->fresh(), 'Provider updated');
    }

    public function destroyProvider($id)
    {
        $provider = HmoProvider::find($id);
        if (!$provider) return $this->sendError('Provider not found', 404);
        $provider->delete();
        return $this->sendResponse(null, 'Provider deleted');
    }

    // ── Enrollees ───────────────────────────────────────────────────────────

    public function enrollments(Request $request)
    {
        $query = PatientHmoEnrollment::with([
            'patient:id,hospital_id,first_name,last_name,phone',
            'provider:id,name,code,scheme_type,coverage_percent',
        ]);

        if ($request->filled('hmo_provider_id')) {
            $query->where('hmo_provider_id', $request->hmo_provider_id);
        }
        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('enrollee_id', 'like', "%{$s}%")
                  ->orWhere('plan_name', 'like', "%{$s}%")
                  ->orWhereHas('patient', fn ($pq) => $pq->where('first_name', 'like', "%{$s}%")->orWhere('last_name', 'like', "%{$s}%"));
            });
        }

        return $this->sendResponse($query->latest()->paginate(30), 'Enrollees retrieved');
    }

    public function storeEnrollment(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'hmo_provider_id' => 'required|integer',
            'enrollee_id' => 'required|string|max:100',
            'plan_name' => 'nullable|string|max:255',
            'relationship' => 'nullable|in:principal,spouse,child,dependent',
            'valid_from' => 'nullable|date',
            'valid_until' => 'nullable|date',
            'status' => 'nullable|in:active,suspended,expired',
            'notes' => 'nullable|string|max:1000',
        ]);

        $patient = Patient::find($validated['patient_id']);
        $provider = HmoProvider::find($validated['hmo_provider_id']);
        if (!$patient || !$provider) {
            return $this->sendError('Invalid patient or HMO/NHIA provider', 422);
        }

        $enrollment = PatientHmoEnrollment::create(array_merge($validated, [
            'relationship' => $validated['relationship'] ?? 'principal',
            'status' => $validated['status'] ?? 'active',
        ]));

        // Also sync summary fields onto patient record for quick reference
        $patient->update([
            'insurance_provider' => $provider->name,
            'insurance_number' => $validated['enrollee_id'],
        ]);

        return $this->sendResponse(
            $enrollment->fresh(['patient:id,hospital_id,first_name,last_name,phone', 'provider:id,name,code,scheme_type,coverage_percent']),
            'Patient enrolled into NHIA/HMO scheme',
            201
        );
    }

    public function destroyEnrollment($id)
    {
        $enrollment = PatientHmoEnrollment::find($id);
        if (!$enrollment) return $this->sendError('Enrollment not found', 404);
        $enrollment->delete();
        return $this->sendResponse(null, 'Enrollment removed');
    }

    // ── Claims & PA Codes ───────────────────────────────────────────────────

    public function claims(Request $request)
    {
        $query = HmoClaim::with([
            'provider:id,name,code,scheme_type',
            'patient:id,hospital_id,first_name,last_name',
            'enrollment:id,enrollee_id,plan_name',
            'creator:id,name',
        ]);

        if ($request->filled('hmo_provider_id')) {
            $query->where('hmo_provider_id', $request->hmo_provider_id);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $s = trim((string) $request->search);
            $query->where(function ($q) use ($s) {
                $q->where('claim_number', 'like', "%{$s}%")
                  ->orWhere('pa_code', 'like', "%{$s}%")
                  ->orWhere('diagnosis', 'like', "%{$s}%");
            });
        }

        return $this->sendResponse($query->latest()->paginate(30), 'HMO/NHIA claims retrieved');
    }

    public function storeClaim(Request $request)
    {
        $validated = $request->validate([
            'hmo_provider_id' => 'required|integer',
            'patient_id' => 'required|integer',
            'enrollment_id' => 'nullable|integer',
            'invoice_id' => 'nullable|integer',
            'pa_code' => 'nullable|string|max:100',
            'diagnosis' => 'nullable|string|max:255',
            'service_description' => 'required|string|max:1000',
            'service_date' => 'required|date',
            'total_amount' => 'required|numeric|min:0',
            'coverage_percent' => 'nullable|numeric|min:0|max:100',
            'status' => 'nullable|in:draft,submitted',
            'notes' => 'nullable|string|max:1000',
        ]);

        $provider = HmoProvider::find($validated['hmo_provider_id']);
        $patient = Patient::find($validated['patient_id']);
        if (!$provider || !$patient) {
            return $this->sendError('Invalid HMO/NHIA provider or patient', 422);
        }

        $total = round((float) $validated['total_amount'], 2);
        $coverage = isset($validated['coverage_percent']) && is_numeric($validated['coverage_percent'])
            ? (float) $validated['coverage_percent']
            : (float) $provider->coverage_percent;

        $hmoAmount = round($total * ($coverage / 100), 2);
        $copayAmount = round(max(0, $total - $hmoAmount), 2);
        $status = $validated['status'] ?? 'submitted';

        $claim = HmoClaim::create([
            'claim_number' => 'CLM-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4)),
            'hmo_provider_id' => $provider->id,
            'patient_id' => $patient->id,
            'enrollment_id' => $validated['enrollment_id'] ?? null,
            'invoice_id' => $validated['invoice_id'] ?? null,
            'created_by' => $request->user()->id,
            'pa_code' => $validated['pa_code'] ?? null,
            'diagnosis' => $validated['diagnosis'] ?? null,
            'service_description' => $validated['service_description'],
            'service_date' => $validated['service_date'],
            'total_amount' => $total,
            'coverage_percent' => $coverage,
            'hmo_amount' => $hmoAmount,
            'copay_amount' => $copayAmount,
            'status' => $status,
            'submitted_at' => $status === 'submitted' ? now() : null,
            'notes' => $validated['notes'] ?? null,
        ]);

        return $this->sendResponse(
            $claim->fresh(['provider:id,name,code,scheme_type', 'patient:id,hospital_id,first_name,last_name', 'enrollment:id,enrollee_id,plan_name']),
            'NHIA/HMO claim recorded',
            201
        );
    }

    public function updateClaimStatus(Request $request, $id)
    {
        $claim = HmoClaim::find($id);
        if (!$claim) return $this->sendError('Claim not found', 404);

        $validated = $request->validate([
            'status' => 'required|in:draft,submitted,approved,paid,rejected',
            'pa_code' => 'nullable|string|max:100',
            'approved_amount' => 'nullable|numeric|min:0',
            'rejection_reason' => 'nullable|string|max:1000',
        ]);

        $updates = ['status' => $validated['status']];
        if (array_key_exists('pa_code', $validated) && $validated['pa_code'] !== null) {
            $updates['pa_code'] = $validated['pa_code'];
        }
        if ($validated['status'] === 'submitted' && !$claim->submitted_at) {
            $updates['submitted_at'] = now();
        }
        if (in_array($validated['status'], ['approved', 'paid'], true)) {
            $updates['approved_amount'] = isset($validated['approved_amount']) && is_numeric($validated['approved_amount'])
                ? (float) $validated['approved_amount']
                : ($claim->approved_amount ?? $claim->hmo_amount);
        }
        if ($validated['status'] === 'paid') {
            $updates['paid_at'] = now();
        }
        if ($validated['status'] === 'rejected') {
            $updates['rejection_reason'] = $validated['rejection_reason'] ?? null;
        }

        $claim->update($updates);
        return $this->sendResponse($claim->fresh(['provider:id,name,code,scheme_type', 'patient:id,hospital_id,first_name,last_name']), 'Claim status updated');
    }
}
