<?php

namespace App\Support;

class TenantContext
{
    private static ?int $tenantId = null;
    private static bool $isSuperAdmin = false;

    public static function set(?int $tenantId, bool $isSuperAdmin = false): void
    {
        self::$tenantId = $tenantId;
        self::$isSuperAdmin = $isSuperAdmin;
    }

    public static function id(): ?int
    {
        return self::$tenantId;
    }

    public static function isSuperAdmin(): bool
    {
        return self::$isSuperAdmin;
    }

    public static function clear(): void
    {
        self::$tenantId = null;
        self::$isSuperAdmin = false;
    }
}
