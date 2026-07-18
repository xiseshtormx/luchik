<?php
// Единая CORS-настройка для всех API-файлов проекта «Лучик».
// При деплое добавьте свой домен в $allowedOrigins.
$allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'http://localhost',
    'http://127.0.0.1',
];

$configuredOrigins = array_filter(array_map('trim', explode(',', getenv('LUCHIK_ALLOWED_ORIGINS') ?: '')));
$allowedOrigins = array_values(array_unique(array_merge($allowedOrigins, $configuredOrigins)));

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: {$origin}");
}

header('Vary: Origin');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
?>
