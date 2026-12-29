<?php

namespace App\Http\Controllers\Api;

use App\Models\DentalTreatmentPlan;
use App\Models\DentalTreatmentPlanItem;
use App\Models\Patient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DentalTreatmentPlanController extends BaseController
{
    public function index(Request $request)
    {
        $query = DentalTreatmentPlan::with([
            'patient:id,hospital_id,first_name,last_name',
            'dentist:id,name',
            'items',
        ]);

        if ($request->filled('patient_id')) {
            $query->where('patient_id', $request->patient_id);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return $this->sendResponse($query->latest()->paginate(20), 'Treatment plans retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => 'required|integer',
            'title' => 'required|string|max:255',
            'status' => 'nullable|in:proposed,approved,in_progress,completed,cancelled',
            'notes' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.tooth_number' => 'nullable|string|max:10',
            'items.*.procedure_name' => 'required|string|max:255',
            'items.*.cost' => 'required|numeric|min:0',
            'items.*.notes' => 'nullable|string|max:500',
        ]);

        if (!Patient::where('id', $validated['patient_id'])->exists()) {
            return $this->sendError('Patient not found', 422);
        }

        $plan = DB::transaction(function () use ($validated, $request) {
            $total = collect($validated['items'])->sum(fn ($i) => (float) $i['cost']);

            $plan = DentalTreatmentPlan::create([
                'patient_id' => $validated['patient_id'],
                'dentist_id' => $request->user()->id,
                'title' => $validated['title'],
                'status' => $validated['status'] ?? 'proposed',
                'total_cost' => round($total, 2),
                'notes' => $validated['notes'] ?? null,
            ]);

            foreach ($validated['items'] as $it) {
                DentalTreatmentPlanItem::create([
                    'treatment_plan_id' => $plan->id,
                    'tooth_number' => $it['tooth_number'] ?? null,
                    'procedure_name' => $it['procedure_name'],
                    'cost' => (float) $it['cost'],
                    'status' => 'pending',
                    'notes' => $it['notes'] ?? null,
                ]);
            }

            return $plan;
        });

        return $this->sendResponse(
            $plan->fresh(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name', 'items']),
            'Dental treatment plan created',
            201
        );
    }

    public function updateStatus(Request $request, $id)
    {
        $plan = DentalTreatmentPlan::find($id);
        if (!$plan) return $this->sendError('Treatment plan not found', 404);

        $validated = $request->validate([
            'status' => 'required|in:proposed,approved,in_progress,completed,cancelled',
        ]);

        $plan->update(['status' => $validated['status']]);
        return $this->sendResponse($plan->fresh(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name', 'items']), 'Treatment plan updated');
    }

    public function toggleItem($planId, $itemId)
    {
        $item = DentalTreatmentPlanItem::where('treatment_plan_id', $planId)->find($itemId);
        if (!$item) return $this->sendError('Treatment item not found', 404);

        $item->update(['status' => $item->status === 'completed' ? 'pending' : 'completed']);
        $plan = DentalTreatmentPlan::with('items')->find($planId);
        if ($plan && $plan->items->every(fn ($i) => $i->status === 'completed')) {
            $plan->update(['status' => 'completed']);
        }

        return $this->sendResponse($plan->fresh(['patient:id,hospital_id,first_name,last_name', 'dentist:id,name', 'items']), 'Treatment item updated');
    }
}
