<?php
declare(strict_types=1);

/**
 * Autentikasi & Otorisasi Admin Default-Deny (T09).
 * Mengikuti OWASP Authorization: periksa sesi + role + CSRF di setiap permintaan mutasi.
 */
final class MpeAdminAuth
{
    public static function startSecureSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') == 443);
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        session_name('MPE_ADMIN_SID');
        session_start();
    }

    public static function login(string $username, string $password, array $adminUsers): array
    {
        self::startSecureSession();
        if (!isset($adminUsers[$username]) || !is_array($adminUsers[$username])) {
            return ['ok' => false, 'error' => 'Kredensial tidak valid.'];
        }
        $user = $adminUsers[$username];
        $hash = (string) ($user['passwordHash'] ?? '');
        if ($hash === '' || !password_verify($password, $hash)) {
            return ['ok' => false, 'error' => 'Kredensial tidak valid.'];
        }

        session_regenerate_id(true);
        $_SESSION['mpe_admin_user'] = $username;
        $_SESSION['mpe_admin_role'] = (string) ($user['role'] ?? 'viewer');
        $_SESSION['mpe_csrf_token'] = bin2hex(random_bytes(32));
        $_SESSION['mpe_login_at'] = time();

        return [
            'ok' => true,
            'user' => $username,
            'role' => $_SESSION['mpe_admin_role'],
            'csrfToken' => $_SESSION['mpe_csrf_token'],
        ];
    }

    /**
     * Default-deny check: wajib dipanggil di awal setiap endpoint admin!
     */
    public static function requireRole(array $allowedRoles = ['owner', 'pricing_admin'], bool $requireCsrf = false, ?string $providedCsrf = null): array
    {
        self::startSecureSession();
        $user = $_SESSION['mpe_admin_user'] ?? null;
        $role = $_SESSION['mpe_admin_role'] ?? null;
        if (!is_string($user) || $user === '' || !is_string($role) || !in_array($role, $allowedRoles, true)) {
            return ['authorized' => false, 'status' => 403, 'error' => 'Akses ditolak (default-deny). Login dengan peran berwenang.'];
        }
        if ($requireCsrf) {
            $expected = (string) ($_SESSION['mpe_csrf_token'] ?? '');
            if ($expected === '' || !is_string($providedCsrf) || !hash_equals($expected, $providedCsrf)) {
                return ['authorized' => false, 'status' => 403, 'error' => 'Token CSRF tidak valid atau kedaluwarsa.'];
            }
        }
        return [
            'authorized' => true,
            'status' => 200,
            'user' => $user,
            'role' => $role,
            'csrfToken' => (string) ($_SESSION['mpe_csrf_token'] ?? ''),
        ];
    }

    public static function logout(): void
    {
        self::startSecureSession();
        $_SESSION = [];
        session_destroy();
    }
}
