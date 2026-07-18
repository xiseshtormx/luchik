<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

$data = luchik_read_json();
$userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);
$noteId = (int)($data['note_id'] ?? 0);
if ($noteId <= 0) luchik_json(['success' => false, 'message' => 'Заметка не найдена'], 404);

$stmt = $conn->prepare('DELETE FROM notes WHERE id = ? AND user_id = ?');
if (!$stmt) luchik_json(['success' => false, 'message' => 'Ошибка при удалении'], 500);
$stmt->bind_param('ii', $noteId, $userId);
if (!$stmt->execute()) luchik_json(['success' => false, 'message' => 'Ошибка при удалении'], 500);

luchik_json(['success' => true, 'message' => 'Заметка удалена']);
?>
