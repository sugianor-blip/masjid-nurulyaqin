<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
requireSecureAdminTransport();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    jsonResponse([
        'authenticated' => !empty($_SESSION['admin_authenticated']),
        'csrfToken' => $_SESSION['csrf_token'] ?? null,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Metode tidak diizinkan.'], 405);
}

$request = requestData();
$action = $request['action'] ?? '';

if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    jsonResponse(['success' => true]);
}

if ($action !== 'login') {
    jsonResponse(['error' => 'Aksi tidak valid.'], 400);
}

if (!adminConfigured()) {
    jsonResponse(['error' => 'Akun admin belum dikonfigurasi di server.'], 503);
}

$now = time();
$rateFile = dataDirectory() . DIRECTORY_SEPARATOR . 'login-rate.json';
if (!is_dir(dataDirectory()) && !mkdir(dataDirectory(), 0700, true)) {
    jsonResponse(['error' => 'Penyimpanan server tidak tersedia.'], 500);
}
$rateHandle = fopen($rateFile, 'c+');
if ($rateHandle === false || !flock($rateHandle, LOCK_EX)) {
    jsonResponse(['error' => 'Layanan login sedang sibuk.'], 503);
}
$rates = json_decode(stream_get_contents($rateHandle) ?: '{}', true);
$rates = is_array($rates) ? $rates : [];
$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$rate = $rates[$ip] ?? ['attempts' => [], 'lockedUntil' => 0];
$rate['attempts'] = array_values(array_filter($rate['attempts'] ?? [], static fn ($time) => is_int($time) && $time > $now - 900));
if (($rate['lockedUntil'] ?? 0) > $now) {
    flock($rateHandle, LOCK_UN);
    fclose($rateHandle);
    jsonResponse(['error' => 'Terlalu banyak percobaan login. Coba lagi beberapa menit.'], 429);
}

$username = trim((string) ($request['username'] ?? ''));
$password = (string) ($request['password'] ?? '');
$valid = hash_equals((string) getenv('MASJID_ADMIN_USERNAME'), $username)
    && password_verify($password, (string) getenv('MASJID_ADMIN_PASSWORD_HASH'));

if (!$valid) {
    $rate['attempts'][] = $now;
    if (count($rate['attempts']) >= 5) {
        $rate['lockedUntil'] = $now + 900;
        $rate['attempts'] = [];
    }
    $rates[$ip] = $rate;
    ftruncate($rateHandle, 0);
    rewind($rateHandle);
    fwrite($rateHandle, json_encode($rates));
    fflush($rateHandle);
    flock($rateHandle, LOCK_UN);
    fclose($rateHandle);
    jsonResponse(['error' => 'Username atau password salah.'], 401);
}

unset($rates[$ip]);
ftruncate($rateHandle, 0);
rewind($rateHandle);
fwrite($rateHandle, json_encode($rates));
fflush($rateHandle);
flock($rateHandle, LOCK_UN);
fclose($rateHandle);

session_regenerate_id(true);
$_SESSION['admin_authenticated'] = true;
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));
jsonResponse(['success' => true, 'csrfToken' => $_SESSION['csrf_token']]);
