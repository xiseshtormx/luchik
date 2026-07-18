<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
require_once __DIR__ . '/database.php';

$userId = luchik_assert_same_user(isset($_GET['user_id']) ? (int)$_GET['user_id'] : null);

$stmt = $conn->prepare('SELECT mood, COUNT(*) as count FROM notes WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) GROUP BY mood');
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось загрузить статистику'], 500);
$stmt->bind_param('i', $userId);
$stmt->execute();
$resultSet = $stmt->get_result();
$stats = [];
while ($row = $resultSet->fetch_assoc()) $stats[$row['mood']] = (int)$row['count'];
$stmt->close();

$moodMap = [
    'great' => ['emoji' => '🌟', 'label' => 'Светло', 'color' => '#FFB74D'],
    'good' => ['emoji' => '🌿', 'label' => 'Спокойно', 'color' => '#65C28B'],
    'normal' => ['emoji' => '●', 'label' => 'Ровно', 'color' => '#9CA3AF'],
    'sad' => ['emoji' => '☔', 'label' => 'Грустно', 'color' => '#6FA8DC'],
    'anxious' => ['emoji' => '⚡', 'label' => 'Тревожно', 'color' => '#FF914D'],
    'tired' => ['emoji' => '☾', 'label' => 'Усталость', 'color' => '#9B83DC'],
];

$result = [];
foreach ($moodMap as $id => $item) {
    $result[] = ['id' => $id, 'emoji' => $item['emoji'], 'label' => $item['label'], 'color' => $item['color'], 'count' => $stats[$id] ?? 0];
}

$summary = ['avg_anxiety' => null, 'avg_energy' => null, 'important_count' => 0];
$hasAnxiety = luchik_column_exists($conn, 'notes', 'anxiety_level');
$hasEnergy = luchik_column_exists($conn, 'notes', 'energy_level');
$hasImportant = luchik_column_exists($conn, 'notes', 'important_for_session');
if ($hasAnxiety || $hasEnergy || $hasImportant) {
    $select = [
        $hasAnxiety ? 'ROUND(AVG(anxiety_level), 1) AS avg_anxiety' : 'NULL AS avg_anxiety',
        $hasEnergy ? 'ROUND(AVG(energy_level), 1) AS avg_energy' : 'NULL AS avg_energy',
        $hasImportant ? 'SUM(CASE WHEN important_for_session = 1 THEN 1 ELSE 0 END) AS important_count' : '0 AS important_count',
    ];
    $summaryStmt = $conn->prepare('SELECT ' . implode(', ', $select) . ' FROM notes WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    if ($summaryStmt) {
        $summaryStmt->bind_param('i', $userId);
        $summaryStmt->execute();
        $summaryRow = $summaryStmt->get_result()?->fetch_assoc();
        if ($summaryRow) {
            $summary = [
                'avg_anxiety' => $summaryRow['avg_anxiety'],
                'avg_energy' => $summaryRow['avg_energy'],
                'important_count' => (int)($summaryRow['important_count'] ?? 0),
            ];
        }
    }
}

luchik_json(['success' => true, 'stats' => $result, 'summary' => $summary]);
?>
