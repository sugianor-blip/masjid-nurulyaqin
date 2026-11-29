<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$dataDir = dataDirectory();
$dataFile = $dataDir . DIRECTORY_SEPARATOR . 'data.json';

if (!is_dir($dataDir) && !mkdir($dataDir, 0775, true)) {
    http_response_code(500);
    echo json_encode(['error' => 'Folder data tidak dapat dibuat.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!file_exists($dataFile)) {
        echo json_encode(null);
        exit;
    }

    $contents = file_get_contents($dataFile);
    if ($contents === false || trim($contents) === '') {
        echo json_encode(null);
        exit;
    }

    json_decode($contents);
    if (json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(500);
        echo json_encode(['error' => 'File data tidak valid.']);
        exit;
    }

    echo $contents;
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireAdmin();
    $data = requestData();
    // Kompatibilitas data lama yang belum memiliki foto buletin.
    $data['bulletinImage'] ??= 'images/masjid.jpeg';

    $isString = static fn ($value, int $max, bool $required = true): bool => is_string($value) && (!$required || trim($value) !== '') && strlen(trim($value)) <= $max;
    $isList = static fn ($value, int $max): bool => is_array($value) && count($value) <= $max;
    if (!$isString($data['announcement'] ?? null, 1000)
        || !$isString($data['bulletin'] ?? null, 20000)
        || !$isString($data['bulletinImage'] ?? '', 2000)
        || !$isList($data['financeEntries'] ?? null, 1000)
        || !$isList($data['fridayTeam'] ?? null, 100)
        || !$isList($data['agendas'] ?? null, 500)) {
        jsonResponse(['error' => 'Struktur atau ukuran data tidak valid.'], 422);
    }

    foreach ($data['financeEntries'] as $entry) {
        if (!is_array($entry)
            || !$isString($entry['id'] ?? null, 80)
            || !is_string($entry['date'] ?? null) || preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $entry['date']) !== 1
            || !in_array($entry['type'] ?? null, ['Pemasukan', 'Pengeluaran'], true)
            || !$isString($entry['category'] ?? null, 100)
            || !$isString($entry['note'] ?? null, 1000)
            || !is_int($entry['amount'] ?? null) || $entry['amount'] < 1 || $entry['amount'] > 1000000000) {
            jsonResponse(['error' => 'Satu atau lebih data kas tidak valid.'], 422);
        }
    }
    foreach ($data['agendas'] as $agenda) {
        if (!is_array($agenda)
            || !$isString($agenda['id'] ?? null, 80)
            || !$isString($agenda['title'] ?? null, 200)
            || !$isString($agenda['datetime'] ?? null, 100)
            || !$isString($agenda['speaker'] ?? null, 150)
            || !$isString($agenda['location'] ?? null, 150)) {
            jsonResponse(['error' => 'Satu atau lebih agenda tidak valid.'], 422);
        }
    }
    foreach ($data['fridayTeam'] as $member) {
        if (!is_array($member) || !$isString($member['role'] ?? null, 100) || !$isString($member['name'] ?? null, 150)) {
            jsonResponse(['error' => 'Data petugas Jumat tidak valid.'], 422);
        }
    }

    $backupDir = $dataDir . DIRECTORY_SEPARATOR . 'backups';
    if (!is_dir($backupDir) && !mkdir($backupDir, 0700, true)) {
        jsonResponse(['error' => 'Folder backup tidak dapat dibuat.'], 500);
    }
    if (file_exists($dataFile)) {
        $backupFile = $backupDir . DIRECTORY_SEPARATOR . 'data-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.json';
        if (!copy($dataFile, $backupFile)) {
            jsonResponse(['error' => 'Backup data gagal dibuat; perubahan dibatalkan.'], 500);
        }
    }

    $encoded = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($encoded === false || file_put_contents($dataFile, $encoded . PHP_EOL, LOCK_EX) === false) {
        http_response_code(500);
        echo json_encode(['error' => 'Data gagal disimpan ke server.']);
        exit;
    }

    jsonResponse(['success' => true]);
}

http_response_code(405);
echo json_encode(['error' => 'Metode tidak diizinkan.']);
