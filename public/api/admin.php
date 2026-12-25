<?php
declare(strict_types=1);

/**
 * Endpoint Admin Terpisah (Default-Deny, CSRF, Versi Tarif Berriwayat).
 * Tidak pernah ditautkan dari navigasi publik.
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
require_once $privateBase . '/AdminAuth.php';

$cfg = mpe_load_config();
mpe_apply_cors_and_method($cfg);

$rulesPath = is_file($privateBase . '/pricing_rules.php')
    ? $privateBase . '/pricing_rules.php'
    : $privateBase . '/pricing_rules.example.php';
$rules = (array) require $rulesPath;

$input = mpe_read_json_body(32768);
$action = (string) ($input['action'] ?? '');

if ($action === 'login') {
    mpe_check_rate_limit('admin_login', 10);
    $res = MpeAdminAuth::login(
        (string) ($input['username'] ?? ''),
        (string) ($input['password'] ?? ''),
        (array) ($rules['adminUsers'] ?? [])
    );
    mpe_send_json($res['ok'] ? 200 : 401, $res);
}

if ($action === 'logout') {
    MpeAdminAuth::logout();
    mpe_send_json(200, ['ok' => true]);
}

if ($action === 'get_rules') {
    $auth = MpeAdminAuth::requireRole(['owner', 'pricing_admin'], false);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }
    $safeRules = $rules;
    unset($safeRules['adminUsers']); // Jangan kirim hash kata sandi ke browser admin
    mpe_send_json(200, [
        'ok' => true,
        'user' => $auth['user'],
        'role' => $auth['role'],
        'csrfToken' => $auth['csrfToken'],
        'rules' => $safeRules,
    ]);
}

if ($action === 'save_tariff_version') {
    $csrf = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($input['csrfToken'] ?? ''));
    $auth = MpeAdminAuth::requireRole(['owner'], true, $csrf);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }

    $profitMode = (string) ($input['profitMode'] ?? 'margin');
    $profitRate = (float) ($input['profitRate'] ?? 0.2);
    if (!in_array($profitMode, ['markup', 'margin'], true) || $profitRate < 0 || ($profitMode === 'margin' && $profitRate >= 1.0)) {
        mpe_send_json(422, ['ok' => false, 'error' => 'Mode atau nilai profit tidak valid.']);
    }

    $historyDir = $privateBase . '/tariff_history';
    if (!is_dir($historyDir)) {
        @mkdir($historyDir, 0750, true);
    }
    $newVersion = 'v-' . gmdate('Ymd-His');
    $entry = [
        'version' => $newVersion,
        'savedAtUtc' => gmdate('c'),
        'savedBy' => $auth['user'],
        'profitMode' => $profitMode,
        'profitRate' => $profitRate,
        'note' => trim((string) ($input['note'] ?? '')),
    ];
    @file_put_contents(
        $historyDir . '/audit.jsonl',
        json_encode($entry, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . PHP_EOL,
        FILE_APPEND | LOCK_EX
    );

    mpe_send_json(200, ['ok' => true, 'version' => $newVersion, 'entry' => $entry]);
}

mpe_send_json(400, ['ok' => false, 'error' => 'Aksi admin tidak dikenal.']);
