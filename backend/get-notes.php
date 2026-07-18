<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

$userId = luchik_assert_same_user(isset($_GET['user_id']) ? (int)$_GET['user_id'] : null);

$select = ['id', 'mood', 'content', 'created_at'];
$optionalColumns = [
    'anxiety_level' => 'NULL AS anxiety_level',
    'energy_level' => 'NULL AS energy_level',
    'sleep_quality' => 'NULL AS sleep_quality',
    'tags' => 'NULL AS tags',
    'important_for_session' => '0 AS important_for_session',
];
foreach ($optionalColumns as $column => $fallback) {
    $select[] = luchik_column_exists($conn, 'notes', $column) ? "`{$column}`" : $fallback;
}

$sql = 'SELECT ' . implode(', ', $select) . ' FROM notes WHERE user_id = ? ORDER BY created_at DESC, id DESC';
$stmt = $conn->prepare($sql);
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось загрузить дневник'], 500);
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$notes = [];
while ($row = $result->fetch_assoc()) $notes[] = $row;

luchik_json(['success' => true, 'notes' => $notes]);
?>
