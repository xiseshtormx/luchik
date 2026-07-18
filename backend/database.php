<?php
mysqli_report(MYSQLI_REPORT_OFF);

$host = getenv('LUCHIK_DB_HOST') ?: 'localhost';
$user = getenv('LUCHIK_DB_USER') ?: 'root';
$password = getenv('LUCHIK_DB_PASSWORD') ?: '';
$database = getenv('LUCHIK_DB_NAME') ?: 'luchik_db';
$port = (int)(getenv('LUCHIK_DB_PORT') ?: 3306);

$conn = new mysqli($host, $user, $password, $database, $port);

if ($conn->connect_error) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    error_log('[database] connection failed: ' . $conn->connect_error);
    echo json_encode([
        'success' => false,
        'message' => 'Не удалось подключиться к базе данных. Проверьте настройки сервера.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$conn->set_charset('utf8mb4');
?>
