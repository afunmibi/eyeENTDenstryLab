<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Api\BaseController;
use App\Support\SubscriptionConfig;
use Illuminate\Http\Request;

class GlobalSettingsController extends BaseController
{
    public function index()
    {
        return $this->sendResponse(SubscriptionConfig::globalSettings(), 'Global settings retrieved');
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'platform_name' => 'sometimes|required|string|max:255',
            'platform_tagline' => 'nullable|string|max:500',
            'support_email' => 'nullable|email|max:255',
            'support_phone' => 'nullable|string|max:50',
            'company_address' => 'nullable|string|max:500',
            'allow_self_registration' => 'sometimes|boolean',
            'maintenance_notice' => 'nullable|string|max:1000',
        ]);

        $updated = SubscriptionConfig::saveGlobalSettings($validated);

        return $this->sendResponse($updated, 'Global settings updated successfully');
    }
}
