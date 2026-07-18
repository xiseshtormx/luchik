<?php
require_once __DIR__ . '/cors.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

mysqli_report(MYSQLI_REPORT_OFF);

$host = getenv('LUCHIK_DB_HOST') ?: 'localhost';
$user = getenv('LUCHIK_DB_USER') ?: 'root';
$password = getenv('LUCHIK_DB_PASSWORD') ?: '';
$database = getenv('LUCHIK_DB_NAME') ?: 'luchik_db';
$port = (int)(getenv('LUCHIK_DB_PORT') ?: 3306);

$connection = @new mysqli($host, $user, $password, $database, $port);
$databaseReady = !$connection->connect_error && $connection->ping();

if ($databaseReady) {
    $connection->close();
}

http_response_code($databaseReady ? 200 : 503);
echo json_encode([
    'success' => $databaseReady,
    'service' => 'luchik-api',
    'database' => $databaseReady ? 'connected' : 'unavailable',
], JSON_UNESCAPED_SLASHES);
