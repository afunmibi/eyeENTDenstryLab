<?php

namespace App\Http\Controllers\Api;

use App\Models\DrugStock;
use App\Models\Prescription;
use App\Models\PrescriptionItem;
use App\Support\BillingClearance;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PrescriptionController extends BaseController
{
    public function index(Request $request)
    {
        $query = Prescription::with(['consultation.visit.patient', 'doctor', 'items.drug']);

        if ($request->has('patient_id')) {
            $query->whereHas('consultation.visit', function ($q) use ($request) {
                $q->where('patient_id', $request->patient_id);
            });
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->has('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        $prescriptions = $query->latest()->paginate(20);

        return $this->sendResponse($prescriptions, 'Prescriptions retrieved successfully');
    }

    public function store(Request $request)
    {
        $request->validate([
            'consultation_id' => 'required|exists:consultations,id',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.drug_id' => 'required|exists:drugs,id',
            'items.*.dosage' => 'required|string|max:255',
            'items.*.frequency' => 'required|string|max:255',
            'items.*.duration' => 'required|string|max:255',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.instructions' => 'nullable|string',
        ]);

        $data = $request->all();
        $data['doctor_id'] = $request->user()->id;
        $data['prescribed_date'] = now();
        $data['status'] = 'active';

        $prescription = DB::transaction(function () use ($data) {
            $prescription = Prescription::create([
                'consultation_id' => $data['consultation_id'],
                'doctor_id' => $data['doctor_id'],
                'prescribed_date' => $data['prescribed_date'],
                'status' => $data['status'],
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                PrescriptionItem::create([
                    'prescription_id' => $prescription->id,
                    'drug_id' => $item['drug_id'],
                    'dosage' => $item['dosage'],
                    'frequency' => $item['frequency'],
                    'duration' => $item['duration'],
                    'quantity' => $item['quantity'],
                    'instructions' => $item['instructions'] ?? null,
                ]);
            }

            return $prescription;
        });

        return $this->sendResponse($prescription->load('items.drug', 'consultation.visit.patient'), 'Prescription created successfully', 201);
    }

    public function show($id)
    {
        $prescription = Prescription::with([
            'consultation.visit.patient',
            'doctor',
            'items.drug',
        ])->find($id);

        if (!$prescription) {
            return $this->sendError('Prescription not found', 404);
        }

        return $this->sendResponse($prescription, 'Prescription retrieved successfully');
    }

    public function updateStatus(Request $request, $id)
    {
        $prescription = Prescription::find($id);

        if (!$prescription) {
            return $this->sendError('Prescription not found', 404);
        }

        $request->validate([
            'status' => 'required|in:active,dispensed_partial,dispensed_full,cancelled',
        ]);

        $prescription->update(['status' => $request->status]);

        return $this->sendResponse($prescription->fresh(), 'Prescription status updated');
    }

    public function confirmClearance(Request $request, $id)
    {
        $prescription = Prescription::find($id);
        if (!$prescription) return $this->sendError('Prescription not found', 404);

        $res = BillingClearance::confirm($prescription, $request);
        if (!$res['ok']) return $this->sendError($res['message'], 422);

        return $this->sendResponse($prescription->fresh()->load('items.drug', 'patient'), 'Payment / PA code clearance confirmed');
    }

    public function dispense(Request $request, $id)
    {
        $prescription = Prescription::with('items.drug', 'patient')->find($id);

        if (!$prescription) {
            return $this->sendError('Prescription not found', 404);
        }

        $check = BillingClearance::check($prescription);
        if (!$check['allowed']) {
            return $this->sendError($check['reason'], 422);
        }

        $request->validate([
            'items' => 'nullable|array',
            'items.*.id' => 'required_with:items|exists:prescription_items,id',
            'items.*.quantity_dispensed' => 'required_with:items|integer|min:0',
        ]);

        $itemsPayload = $request->input('items');
        if (empty($itemsPayload)) {
            $itemsPayload = $prescription->items->map(fn ($it) => [
                'id' => $it->id,
                'quantity_dispensed' => max(0, (int) $it->quantity - (int) ($it->quantity_dispensed ?? 0)),
            ])->toArray();
        }

        DB::transaction(function () use ($request, $prescription, $itemsPayload) {
            $totalItems = $prescription->items->count();
            $fullyDispensed = 0;

            foreach ($itemsPayload as $dispensedItem) {
                $item = $prescription->items()->find($dispensedItem['id']);
                if (!$item) continue;

                $quantityToDispense = min($dispensedItem['quantity_dispensed'], $item->quantity - ($item->quantity_dispensed ?? 0));

                if ($quantityToDispense > 0) {
                    $item->update([
                        'quantity_dispensed' => ($item->quantity_dispensed ?? 0) + $quantityToDispense,
                    ]);

                    $drug = $item->drug;
                    if ($drug) {
                        $newStock = max(0, (int) $drug->current_stock - $quantityToDispense);
                        $drug->update(['current_stock' => $newStock]);

                        DrugStock::create([
                            'drug_id' => $drug->id,
                            'user_id' => $request->user()->id,
                            'type' => 'out',
                            'quantity' => $quantityToDispense,
                            'balance_after' => $newStock,
                            'reference' => "RX-{$prescription->id}",
                            'reason' => "Dispensed for prescription #{$prescription->id}",
                        ]);
                    }
                }

                if ($item->quantity_dispensed >= $item->quantity) {
                    $fullyDispensed++;
                }
            }

            if ($totalItems === 0 || $fullyDispensed === $totalItems) {
                $prescription->update(['status' => 'dispensed']);
            } elseif ($fullyDispensed > 0) {
                $prescription->update(['status' => 'dispensed_partial']);
            }
        });

        return $this->sendResponse($prescription->fresh()->load('items.drug'), 'Prescription dispensed successfully');
    }
}
