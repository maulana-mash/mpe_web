<?php
declare(strict_types=1);

/**
 * Endpoint POST Permintaan Penawaran Idempotent (Fase F6: T11).
 * 1. Simpan dulu ke storage privat (di luar public_html) dengan idempotency key.
 * 2. Buat ID referensi resmi server setelah penyimpanan berhasil.
 * 3. Coba kirim email notifikasi dan laporkan status notifikasi secara jujur (tidak menjanjikan antrean retry fiktif).
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
require_once $privateBase . '/InquiryStore.php';

$cfg = mpe_load_config();
mpe_apply_cors_and_method($cfg);
mpe_check_rate_limit('reserve', (int) ($cfg['RATE_LIMIT_MAX_PER_HOUR'] ?? 20));

$input = mpe_read_json_body(32768);

if (trim((string) ($input['website'] ?? '')) !== '') {
    mpe_send_json(200, ['ok' => true, 'status' => 'recorded', 'id' => 'MPE-IGNORED', 'mailSent' => false]);
}

$name = mpe_clean_header_value((string) ($input['name'] ?? ''));
$phone = mpe_clean_header_value((string) ($input['phone'] ?? ''));
$email = mpe_clean_header_value((string) ($input['email'] ?? ''));
$customerNote = trim(str_replace("\0", '', (string) ($input['customerNote'] ?? ($input['message'] ?? ''))));
$idempotencyKey = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($input['idempotencyKey'] ?? '')) ?? '';

if (mb_strlen($name) < 2 || mb_strlen($name) > 160) {
    mpe_send_json(422, ['ok' => false, 'status' => 'not_sent', 'error' => 'Nama lengkap/perusahaan wajib diisi (2-160 karakter).']);
}
if (strlen(preg_replace('/\D+/', '', $phone) ?? '') < 9) {
    mpe_send_json(422, ['ok' => false, 'status' => 'not_sent', 'error' => 'Nomor telepon/WA minimal 9 digit angka.']);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    mpe_send_json(422, ['ok' => false, 'status' => 'not_sent', 'error' => 'Format alamat email tidak valid.']);
}
if (mb_strlen($customerNote) < 5 || mb_strlen($customerNote) > 6000) {
    mpe_send_json(422, ['ok' => false, 'status' => 'not_sent', 'error' => 'Spesifikasi atau catatan kebutuhan wajib diisi.']);
}

$record = [
    'name' => $name,
    'phone' => $phone,
    'email' => $email,
    'customerNote' => $customerNote,
    'spec' => is_array($input['spec'] ?? null) ? $input['spec'] : null,
    'selectedShipping' => is_array($input['selectedShipping'] ?? null) ? $input['selectedShipping'] : null,
    'ipHash' => hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown')),
];

$saved = MpeInquiryStore::saveIdempotent($privateBase . '/inquiries_data', $record, $idempotencyKey);
if (empty($saved['saved']) || empty($saved['id'])) {
    mpe_send_json(500, [
        'ok' => false,
        'status' => 'not_sent',
        'error' => 'Permintaan belum tersimpan di server. Silakan coba lagi atau salin spesifikasi untuk dikirim lewat kontak resmi.',
    ]);
}

$inquiryId = (string) $saved['id'];
$isDuplicate = !empty($saved['duplicate']);
$mailSent = false;

if (!$isDuplicate) {
    $toEmail = mpe_clean_header_value((string) ($cfg['RESERVATION_TO_EMAIL'] ?? ''));
    $fromEmail = mpe_clean_header_value((string) ($cfg['RESERVATION_FROM_EMAIL'] ?? 'noreply@mentaripagiengineering.com'));
    $fromName = mpe_clean_header_value((string) ($cfg['RESERVATION_FROM_NAME'] ?? 'Web Mentari Pagi Engineering'));
    $subject = sprintf('[Penawaran %s] %s', $inquiryId, $name);
    $body = "ID Referensi: {$inquiryId}\r\nNama: {$name}\r\nTelp/WA: {$phone}\r\nEmail: {$email}\r\n\r\nCatatan & Spesifikasi:\r\n{$customerNote}\r\n";
    $headers = implode("\r\n", [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'From: ' . $fromName . ' <' . $fromEmail . '>',
        'Reply-To: ' . $name . ' <' . $email . '>',
    ]);
    if ($toEmail !== '' && filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
        $mailSent = @mail($toEmail, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);
    }
}

mpe_send_json(200, [
    'ok' => true,
    'status' => 'recorded',
    'duplicate' => $isDuplicate,
    'id' => $inquiryId,
    'mailSent' => $mailSent,
    'notificationStatus' => $isDuplicate
        ? 'Permintaan yang sama sudah tercatat sebelumnya (duplikasi dicegah).'
        : ($mailSent
            ? 'Notifikasi email ke tim sales berhasil dikirim.'
            : 'Permintaan tercatat di sistem admin; notifikasi email belum terkirim (tidak ada antrean otomatis, silakan simpan ID referensi Anda).'),
]);
