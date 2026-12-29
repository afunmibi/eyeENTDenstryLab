<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Api\BaseController;
use App\Support\SubscriptionConfig;
use Illuminate\Http\Request;

class PricingController extends BaseController
{
    public function show()
    {
        return $this->sendResponse([
            'plans' => SubscriptionConfig::rawPlanPrices(),
            'computed_plans' => SubscriptionConfig::plans(),
            'specialty_prices' => SubscriptionConfig::rawSpecialtyPrices(),
            'bundle_discount_percent' => SubscriptionConfig::bundleDiscountPercent(),
            'trial_days' => SubscriptionConfig::trialDays(),
            'currency' => SubscriptionConfig::currency(),
            'bank' => SubscriptionConfig::bank(),
        ], 'Pricing configuration retrieved');
    }

    public function update(Request $request)
    {
        $request->validate([
            'plans' => 'required|array',
            'plans.monthly' => 'required|numeric|min:0',
            'plans.quarterly' => 'required|numeric|min:0',
            'plans.biannual' => 'required|numeric|min:0',
            'plans.annual' => 'required|numeric|min:0',
            'specialty_prices' => 'nullable|array',
            'specialty_prices.*' => 'nullable|array',
            'specialty_prices.*.monthly' => 'nullable|numeric|min:0',
            'specialty_prices.*.quarterly' => 'nullable|numeric|min:0',
            'specialty_prices.*.biannual' => 'nullable|numeric|min:0',
            'specialty_prices.*.annual' => 'nullable|numeric|min:0',
            'bundle_discount_percent' => 'nullable|numeric|min:0|max:90',
            'trial_days' => 'required|integer|min:0|max:365',
            'bank' => 'sometimes|array',
            'bank.bank_name' => 'required_with:bank|string|max:255',
            'bank.account_name' => 'required_with:bank|string|max:255',
            'bank.account_number' => 'required_with:bank|string|max:100',
            'bank.instructions' => 'nullable|string|max:1000',
        ]);

        SubscriptionConfig::save($request->only(['plans', 'specialty_prices', 'bundle_discount_percent', 'trial_days', 'bank']));

        return $this->show();
    }
}
