<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
}

require_once __DIR__ . '/database.php';
require_once __DIR__ . '/availability.php';

$specialistId = (int)($_GET['specialist_id'] ?? 0);
$date = trim((string)($_GET['date'] ?? ''));

if ($specialistId <= 0 || $date === '') {
    luchik_json(['success' => false, 'message' => 'Укажите специалиста и дату'], 422);
}

$dateError = luchik_booking_validation_error($date, '23:59');
if ($dateError) luchik_json(['success' => false, 'message' => $dateError], 422);

$activeCondition = luchik_column_exists($conn, 'specialists', 'is_active')
    ? ' AND COALESCE(is_active, 1) = 1'
    : '';
$stmt = $conn->prepare("SELECT id FROM specialists WHERE id = ?{$activeCondition} LIMIT 1");
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось проверить расписание'], 500);
$stmt->bind_param('i', $specialistId);
$stmt->execute();
$specialist = $stmt->get_result()?->fetch_assoc();
$stmt->close();

if (!$specialist) {
    luchik_json(['success' => false, 'message' => 'Специалист сейчас недоступен'], 404);
}

luchik_json([
    'success' => true,
    'date' => $date,
    'slots' => luchik_available_slots($conn, $specialistId, $date),
    'timezone' => luchik_booking_timezone()->getName(),
]);
