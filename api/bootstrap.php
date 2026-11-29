<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');

function dataDirectory(): string
{
    $configured = trim((string) getenv('MASJID_DATA_DIR'));
    if ($configured !== '') {
        return rtrim($configured, DIRECTORY_SEPARATOR);
    }

    // Lokasi pengujian XAMPP, berada di luar C:\\xampp\\htdocs.
    return 'C:' . DIRECTORY_SEPARATOR . 'xampp' . DIRECTORY_SEPARATOR . 'masjid-data';
}

session_name('masjid_admin');
ini_set('session.use_strict_mode', '1');
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_samesite', 'Strict');

function isLocalRequest(): bool
{
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    return preg_match('/^(localhost|127\\.0\\.0\\.1)(:\\d+)?$/', $host) === 1;
}

function isHttpsRequest(): bool
{
    return !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
}

session_set_cookie_params([
    'httponly' => true,
    'secure' => !isLocalRequest(),
    'samesite' => 'Strict',
]);
$sessionDir = dataDirectory() . DIRECTORY_SEPARATOR . 'sessions';
if (!is_dir($sessionDir) && !mkdir($sessionDir, 0700, true)) {
    http_response_code(500);
    echo json_encode(['error' => 'Penyimpanan sesi server tidak tersedia.']);
    exit;
}
session_save_path($sessionDir);
if (!@session_start()) {
    http_response_code(500);
    echo json_encode(['error' => 'Sesi server tidak dapat dimulai.']);
    exit;
}

function jsonResponse(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function requestData(): array
{
    $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        jsonResponse(['error' => 'Content-Type harus application/json.'], 415);
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 150000) {
        jsonResponse(['error' => 'Ukuran data melebihi batas.'], 413);
    }
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) {
        jsonResponse(['error' => 'Data yang dikirim tidak valid.'], 400);
    }
    return $data;
}

function requireSecureAdminTransport(): void
{
    if (!isLocalRequest() && !isHttpsRequest()) {
        jsonResponse(['error' => 'Akses admin hanya tersedia melalui HTTPS.'], 403);
    }
}

function adminConfigured(): bool
{
    return (string) getenv('MASJID_ADMIN_USERNAME') !== ''
        && (string) getenv('MASJID_ADMIN_PASSWORD_HASH') !== '';
}

function requireAdmin(): void
{
    requireSecureAdminTransport();
    if (empty($_SESSION['admin_authenticated'])) {
        jsonResponse(['error' => 'Silakan login sebagai admin.'], 401);
    }

    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || !hash_equals($_SESSION['csrf_token'] ?? '', $token)) {
        jsonResponse(['error' => 'Token keamanan tidak valid.'], 403);
    }
}
