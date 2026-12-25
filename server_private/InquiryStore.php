<?php
declare(strict_types=1);

/**
 * Penyimpanan Permintaan Penawaran Privat + Idempotency Key (Fase F6: T11).
 * Menyimpan di direktori privat di luar public_html agar sales tetap melihat seluruh permintaan
 * walaupun pengiriman email gagal, dan mencegah duplikasi saat pelanggan melakukan retry.
 */
final class MpeInquiryStore
{
    public static function saveIdempotent(string $storageDir, array $record, string $idempotencyKey): array
    {
        if (!is_dir($storageDir)) {
            @mkdir($storageDir, 0750, true);
        }
        $logFile = $storageDir . '/inquiries.jsonl';
        $lockFile = $storageDir . '/inquiries.lock';

        $lockFp = @fopen($lockFile, 'c+');
        if ($lockFp === false) {
            return ['saved' => false, 'duplicate' => false, 'error' => 'Gagal membuka kunci penyimpanan privat.'];
        }

        $result = ['saved' => false, 'duplicate' => false, 'id' => ''];
        if (flock($lockFp, LOCK_EX)) {
            // Cek apakah idempotencyKey sudah pernah disimpan sebelumnya (cegah duplikasi retry: T11)
            if ($idempotencyKey !== '' && is_file($logFile)) {
                $lines = @file($logFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
                foreach ($lines as $line) {
                    $existing = json_decode($line, true);
                    if (is_array($existing) && ($existing['idempotencyKey'] ?? '') === $idempotencyKey) {
                        $result = [
                            'saved' => true,
                            'duplicate' => true,
                            'id' => (string) ($existing['id'] ?? ''),
                            'record' => $existing,
                        ];
                        flock($lockFp, LOCK_UN);
                        fclose($lockFp);
                        return $result;
                    }
                }
            }

            $id = 'MPE-' . gmdate('Ymd-His') . '-' . strtoupper(bin2hex(random_bytes(3)));
            $record['id'] = $id;
            $record['idempotencyKey'] = $idempotencyKey;
            $record['savedAtUtc'] = gmdate('c');

            $encoded = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
            $bytes = @file_put_contents($logFile, $encoded, FILE_APPEND | LOCK_EX);
            if ($bytes !== false && $bytes > 0) {
                $result = ['saved' => true, 'duplicate' => false, 'id' => $id, 'record' => $record];
            }
            flock($lockFp, LOCK_UN);
        }
        fclose($lockFp);
        return $result;
    }

    public static function listRecent(string $storageDir, int $limit = 50): array
    {
        $logFile = $storageDir . '/inquiries.jsonl';
        if (!is_file($logFile)) {
            return [];
        }
        $lines = @file($logFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
        $items = [];
        foreach (array_reverse($lines) as $line) {
            $decoded = json_decode($line, true);
            if (is_array($decoded)) {
                $items[] = $decoded;
                if (count($items) >= $limit) {
                    break;
                }
            }
        }
        return $items;
    }
}
