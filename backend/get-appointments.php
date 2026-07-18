<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

$userId = luchik_assert_same_user(isset($_GET['user_id']) ? (int)$_GET['user_id'] : null);

// Стандарт: appointments.specialist_id хранит specialists.id.
// Для старых записей оставлен fallback на specialists.user_id, чтобы уже созданные записи не пропали.
$sql = "
    SELECT
        a.*,
        COALESCE(s_by_id.id, s_by_user.id) AS resolved_specialist_id,
        COALESCE(u.name, 'Специалист Лучика') AS specialist_name,
        COALESCE(u.avatar, '') AS specialist_avatar,
        COALESCE(s_by_id.specialization, s_by_user.specialization, '') AS specialization,
        COALESCE(serv.name, 'Индивидуальная консультация') AS service_name,
        COALESCE(NULLIF(serv.price, 0), s_by_id.price_per_hour, s_by_user.price_per_hour, 0) AS price
    FROM appointments a
    LEFT JOIN specialists s_by_id ON s_by_id.id = a.specialist_id
    LEFT JOIN specialists s_by_user ON s_by_id.id IS NULL AND s_by_user.user_id = a.specialist_id
    LEFT JOIN users u ON u.id = COALESCE(s_by_id.user_id, s_by_user.user_id)
    LEFT JOIN services serv ON a.service_id = serv.id
    WHERE a.client_id = ?
    ORDER BY a.appointment_date DESC, a.appointment_time DESC, a.id DESC
";

$stmt = $conn->prepare($sql);
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось загрузить записи'], 500);
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$appointments = [];
while ($row = $result->fetch_assoc()) $appointments[] = $row;

luchik_json(['success' => true, 'appointments' => $appointments]);
?>
