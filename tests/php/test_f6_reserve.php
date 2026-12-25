<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server_private/InquiryStore.php';

$tmpDir = sys_get_temp_dir() . '/mpe_f6_test_' . bin2hex(random_bytes(4));
$r1 = MpeInquiryStore::saveIdempotent($tmpDir, ['name' => 'PT Uji', 'email' => 'uji@example.com'], 'idem_key_001');
$r2 = MpeInquiryStore::saveIdempotent($tmpDir, ['name' => 'PT Uji', 'email' => 'uji@example.com'], 'idem_key_001');

if (!$r1['saved'] || $r1['duplicate'] !== false) {
    fwrite(STDERR, "[FAIL] Penyimpanan pertama gagal\n");
    exit(1);
}
if (!$r2['saved'] || $r2['duplicate'] !== true || $r2['id'] !== $r1['id']) {
    fwrite(STDERR, "[FAIL] Retry idempotency seharusnya mengembalikan ID sama tanpa duplikasi\n");
    exit(1);
}
$list = MpeInquiryStore::listRecent($tmpDir, 10);
if (count($list) !== 1) {
    fwrite(STDERR, "[FAIL] Jumlah record harus 1, ditemukan " . count($list) . "\n");
    exit(1);
}

@unlink($tmpDir . '/inquiries.jsonl');
@unlink($tmpDir . '/inquiries.lock');
@rmdir($tmpDir);
echo "[PASS] T11 Idempotency & penyimpanan privat tanpa duplikasi lulus.\n";
