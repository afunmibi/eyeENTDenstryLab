<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSpecialtyAccess
{
    public function handle(Request $request, Closure $next, string ...$modules): Response
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated.'], 401);
        }

        if ($user->is_super_admin) {
            return $next($request);
        }

        $user->loadMissing('tenant', 'role');

        foreach ($modules as $module) {
            if ($user->canAccessModule($module)) {
                return $next($request);
            }
        }

        $specs = $user->effectiveSpecialties();
        $labels = array_map(
            fn ($s) => config("specialties.items.{$s}.label", ucfirst($s)),
            $specs
        );
        $label = implode(' + ', $labels);

        return response()->json([
            'success' => false,
            'code' => 'specialty_forbidden',
            'specialty' => $specs[0] ?? 'all',
            'specialties' => $specs,
            'home_path' => $user->homePath(),
            'message' => "Access denied. Your workspace is registered for {$label} only.",
        ], 403);
    }
}
