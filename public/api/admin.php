<?php
declare(strict_types=1);

/**
 * Endpoint Admin Terpisah (Paket R4: Default-Deny, CSRF, Inbox Penawaran, & Listing Shopee Resmi).
 * Setiap aksi non-login wajib memverifikasi sesi + role + CSRF (untuk mutasi) di server.
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
require_once $privateBase . '/AdminAuth.php';
require_once $privateBase . '/InquiryStore.php';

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
    unset($safeRules['adminUsers']);
    $safeRules['policyMode'] = (string) ($rules['profitMode'] ?? 'margin');
    mpe_send_json(200, [
        'ok' => true,
        'user' => $auth['user'],
        'role' => $auth['role'],
        'csrfToken' => $auth['csrfToken'],
        'rules' => $safeRules,
    ]);
}

if ($action === 'list_inquiries') {
    $auth = MpeAdminAuth::requireRole(['owner', 'pricing_admin', 'sales'], false);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }
    $items = MpeInquiryStore::listRecent($privateBase . '/inquiries_data', 50);
    mpe_send_json(200, ['ok' => true, 'items' => $items]);
}

if ($action === 'get_shopee_listings') {
    $auth = MpeAdminAuth::requireRole(['owner', 'pricing_admin'], false);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }
    $file = is_file($privateBase . '/shopee_listings.php')
        ? $privateBase . '/shopee_listings.php'
        : $privateBase . '/shopee_listings.example.php';
    mpe_send_json(200, ['ok' => true, 'listings' => (array) require $file]);
}

if ($action === 'save_tariff_version') {
    $csrf = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($input['csrfToken'] ?? ''));
    $auth = MpeAdminAuth::requireRole(['owner'], true, $csrf);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }

    $profitMode = (string) ($input['profitMode'] ?? '');
    $profitRate = (float) ($input['profitRate'] ?? -1);
    if (!in_array($profitMode, ['markup', 'margin'], true) || $profitRate < 0 || ($profitMode === 'margin' && $profitRate >= 1.0)) {
        mpe_send_json(422, ['ok' => false, 'error' => 'Mode atau nilai kebijakan tidak valid.']);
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

if ($action === 'save_shopee_listing') {
    $csrf = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($input['csrfToken'] ?? ''));
    $auth = MpeAdminAuth::requireRole(['owner'], true, $csrf);
    if (!$auth['authorized']) {
        mpe_send_json($auth['status'], ['ok' => false, 'error' => $auth['error']]);
    }

    $productId = preg_replace('/[^a-z0-9-]/', '', (string) ($input['productId'] ?? '')) ?? '';
    $url = trim((string) ($input['url'] ?? ''));
    $active = !empty($input['active']);
    if ($url !== '') {
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
        if ($scheme !== 'https' || !in_array($host, ['shopee.co.id', 'www.shopee.co.id'], true)) {
            mpe_send_json(422, ['ok' => false, 'error' => 'URL Shopee wajib menggunakan HTTPS pada domain resmi shopee.co.id.']);
        }
    }

    $auditDir = $privateBase . '/tariff_history';
    if (!is_dir($auditDir)) {
        @mkdir($auditDir, 0750, true);
    }
    $log = [
        'type' => 'shopee_listing_update',
        'savedAtUtc' => gmdate('c'),
        'savedBy' => $auth['user'],
        'productId' => $productId,
        'active' => $active && $url !== '',
        'url' => $url,
    ];
    @file_put_contents(
        $auditDir . '/shopee_audit.jsonl',
        json_encode($log, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . PHP_EOL,
        FILE_APPEND | LOCK_EX
    );
    mpe_send_json(200, ['ok' => true, 'entry' => $log]);
}

mpe_send_json(403, ['ok' => false, 'error' => 'Aksi admin ditolak (default-deny).']);
