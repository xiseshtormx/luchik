<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

if (!luchik_column_exists($conn, 'notes', 'important_for_session')) {
    luchik_json(['success' => false, 'message' => 'Нужно применить SQL-миграцию дневника перед использованием этой функции.'], 500);
}

$data = luchik_read_json();
$userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);
$noteId = (int)($data['note_id'] ?? 0);
$important = !empty($data['important_for_session']) ? 1 : 0;
if ($noteId <= 0) luchik_json(['success' => false, 'message' => 'Заметка не найдена'], 404);

$stmt = $conn->prepare('UPDATE notes SET important_for_session = ? WHERE id = ? AND user_id = ?');
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не получилось обновить отметку'], 500);
$stmt->bind_param('iii', $important, $noteId, $userId);
if (!$stmt->execute()) luchik_json(['success' => false, 'message' => 'Не получилось обновить отметку'], 500);

luchik_json(['success' => true, 'message' => 'Отметка обновлена']);
?>
