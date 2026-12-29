<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function handle(Request $request, Closure $next, ?string $mode = null): Response
    {
        TenantContext::clear();

        $user = $request->user();
        if (!$user) {
            return $next($request);
        }

        if ($user->is_super_admin) {
            $impersonatedTenantId = $request->header('X-Tenant-Id');
            TenantContext::set($impersonatedTenantId ? (int) $impersonatedTenantId : null, true);

            try {
                return $next($request);
            } finally {
                TenantContext::clear();
            }
        }

        if (!$user->tenant_id) {
            return response()->json([
                'success' => false,
                'message' => 'User account is not associated with any clinic tenant.',
            ], 403);
        }

        $tenant = Tenant::find($user->tenant_id);
        if (!$tenant || $tenant->isSuspended()) {
            return response()->json([
                'success' => false,
                'message' => 'Your clinic account has been suspended. Please contact support.',
            ], 403);
        }

        TenantContext::set($tenant->id, false);

        // Block clinic modules once trial/subscription lapses (billing routes stay open)
        if ($mode !== 'lenient' && !$tenant->hasActiveAccess()) {
            TenantContext::clear();
            return response()->json([
                'success' => false,
                'code' => 'subscription_expired',
                'message' => 'Your trial or subscription has expired. Please renew to continue.',
            ], 402);
        }

        try {
            return $next($request);
        } finally {
            TenantContext::clear();
        }
    }
}
