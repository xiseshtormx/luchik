<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/availability.php';

$data = luchik_read_json();
$clientId = luchik_assert_same_user(isset($data['client_id']) ? (int)$data['client_id'] : null);
$specialistId = (int)($data['specialist_id'] ?? 0); // specialists.id
$date = trim((string)($data['date'] ?? ''));
$time = trim((string)($data['time'] ?? ''));
$serviceId = (int)($data['service_id'] ?? 1);
$notes = trim((string)($data['notes'] ?? ''));

if ($specialistId <= 0 || $date === '' || $time === '') {
    luchik_json(['success' => false, 'message' => 'Не все поля заполнены'], 422);
}

$time = substr($time, 0, 5);
$dateError = luchik_booking_validation_error($date, $time);
if ($dateError) luchik_json(['success' => false, 'message' => $dateError], 422);
if (mb_strlen($notes) > 2000) luchik_json(['success' => false, 'message' => 'Комментарий слишком длинный'], 422);

$checkClientSql = luchik_column_exists($conn, 'users', 'is_blocked')
    ? "SELECT id FROM users WHERE id = ? AND role = 'client' AND COALESCE(is_blocked, 0) = 0"
    : "SELECT id FROM users WHERE id = ? AND role = 'client'";
$checkClient = $conn->prepare($checkClientSql);
if (!$checkClient) luchik_json(['success' => false, 'message' => 'Не удалось проверить пользователя'], 500);
$checkClient->bind_param('i', $clientId);
$checkClient->execute();
if (!$checkClient->get_result()?->fetch_assoc()) {
    luchik_json(['success' => false, 'message' => 'Пользователь не найден. Войдите в аккаунт ещё раз.'], 403);
}
$checkClient->close();

$specialistSql = luchik_column_exists($conn, 'specialists', 'is_active')
    ? "SELECT id FROM specialists WHERE id = ? AND COALESCE(is_active, 1) = 1 LIMIT 1"
    : "SELECT id FROM specialists WHERE id = ? LIMIT 1";
$checkSpecialist = $conn->prepare($specialistSql);
if (!$checkSpecialist) luchik_json(['success' => false, 'message' => 'Не удалось проверить специалиста'], 500);
$checkSpecialist->bind_param('i', $specialistId);
$checkSpecialist->execute();
if (!$checkSpecialist->get_result()?->fetch_assoc()) {
    luchik_json(['success' => false, 'message' => 'Специалист не найден. Пожалуйста, обновите страницу.'], 404);
}
$checkSpecialist->close();

$availableSlots = luchik_available_slots($conn, $specialistId, $date);
if (!in_array($time, $availableSlots, true)) {
    luchik_json(['success' => false, 'message' => 'Это время уже занято или недоступно. Обновите расписание.'], 409);
}

if (luchik_table_exists($conn, 'services')) {
    $checkService = $conn->prepare('SELECT id FROM services WHERE id = ? LIMIT 1');
    if (!$checkService) luchik_json(['success' => false, 'message' => 'Не удалось проверить услугу'], 500);
    $checkService->bind_param('i', $serviceId);
    $checkService->execute();
    if (!$checkService->get_result()?->fetch_assoc()) {
        luchik_json(['success' => false, 'message' => 'Выбранная услуга недоступна'], 422);
    }
    $checkService->close();
}

$timeSql = $time . ':00';
$conn->begin_transaction();

$checkTime = $conn->prepare("SELECT id FROM appointments WHERE specialist_id = ? AND appointment_date = ? AND appointment_time = ? AND status IN ('pending', 'confirmed') LIMIT 1 FOR UPDATE");
if (!$checkTime) {
    $conn->rollback();
    luchik_json(['success' => false, 'message' => 'Не удалось проверить свободное время'], 500);
}
$checkTime->bind_param('iss', $specialistId, $date, $timeSql);
$checkTime->execute();
if ($checkTime->get_result()?->fetch_assoc()) {
    $conn->rollback();
    luchik_json(['success' => false, 'message' => 'Это время уже занято, выберите другое'], 409);
}
$checkTime->close();

$checkClientTime = $conn->prepare("SELECT id FROM appointments WHERE client_id = ? AND appointment_date = ? AND appointment_time = ? AND status IN ('pending', 'confirmed') LIMIT 1 FOR UPDATE");
if (!$checkClientTime) {
    $conn->rollback();
    luchik_json(['success' => false, 'message' => 'Не удалось проверить ваши записи'], 500);
}
$checkClientTime->bind_param('iss', $clientId, $date, $timeSql);
$checkClientTime->execute();
if ($checkClientTime->get_result()?->fetch_assoc()) {
    $conn->rollback();
    luchik_json(['success' => false, 'message' => 'На это время у вас уже есть другая запись'], 409);
}
$checkClientTime->close();

$stmt = $conn->prepare("INSERT INTO appointments (client_id, specialist_id, service_id, appointment_date, appointment_time, status, notes) VALUES (?, ?, ?, ?, ?, 'pending', ?)");
if (!$stmt) {
    $conn->rollback();
    luchik_json(['success' => false, 'message' => 'Не удалось создать запись'], 500);
}
$stmt->bind_param('iiisss', $clientId, $specialistId, $serviceId, $date, $timeSql, $notes);

if (!$stmt->execute()) {
    $duplicateSlot = $stmt->errno === 1062;
    error_log('[book-appointment] ' . $stmt->error);
    $stmt->close();
    $conn->rollback();
    luchik_json([
        'success' => false,
        'message' => $duplicateSlot ? 'Этот слот только что заняли. Выберите другое время.' : 'Ошибка при записи'
    ], $duplicateSlot ? 409 : 500);
}
$appointmentId = (int)$conn->insert_id;
$stmt->close();

// Создаём чат по записи, если таблицы чата уже поддерживаются проектом.
if (luchik_table_exists($conn, 'chat_threads')) {
    $specialistUserId = null;
    $specialistStmt = $conn->prepare('SELECT user_id FROM specialists WHERE id = ? LIMIT 1');
    if ($specialistStmt) {
        $specialistStmt->bind_param('i', $specialistId);
        $specialistStmt->execute();
        $specialistRow = $specialistStmt->get_result()?->fetch_assoc();
        $specialistUserId = isset($specialistRow['user_id']) ? (int)$specialistRow['user_id'] : null;
        $specialistStmt->close();
    }
    $threadStmt = $conn->prepare('INSERT INTO chat_threads (client_user_id, specialist_user_id, specialist_id, appointment_id) VALUES (?, ?, ?, ?)');
    if ($threadStmt) {
        $threadStmt->bind_param('iiii', $clientId, $specialistUserId, $specialistId, $appointmentId);
        $threadStmt->execute();
        $threadStmt->close();
    }
}

$conn->commit();

luchik_json(['success' => true, 'message' => 'Запись успешно создана', 'appointment_id' => $appointmentId]);
?>
