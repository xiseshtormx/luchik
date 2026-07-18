<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

$data = luchik_read_json();
$userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);
$appointmentId = (int)($data['appointment_id'] ?? 0);
if ($appointmentId <= 0) luchik_json(['success' => false, 'message' => 'Запись не найдена'], 404);

$check = $conn->prepare('SELECT status FROM appointments WHERE id = ? AND client_id = ? LIMIT 1');
if (!$check) luchik_json(['success' => false, 'message' => 'Не удалось проверить запись'], 500);
$check->bind_param('ii', $appointmentId, $userId);
$check->execute();
$appointment = $check->get_result()?->fetch_assoc();
$check->close();

if (!$appointment) luchik_json(['success' => false, 'message' => 'Запись не найдена'], 404);
if (!in_array((string)$appointment['status'], ['pending', 'confirmed'], true)) {
    luchik_json(['success' => false, 'message' => 'Эту запись уже нельзя отменить'], 409);
}

$stmt = $conn->prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ? AND client_id = ? AND status IN ('pending', 'confirmed')");
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось отменить запись'], 500);
$stmt->bind_param('ii', $appointmentId, $userId);
if (!$stmt->execute() || $stmt->affected_rows !== 1) {
    luchik_json(['success' => false, 'message' => 'Статус записи уже изменился. Обновите страницу.'], 409);
}

luchik_json(['success' => true, 'message' => 'Запись отменена']);
?>
