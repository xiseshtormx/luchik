<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
}

require_once __DIR__ . '/database.php';

function bindDynamicParams(mysqli_stmt $stmt, string $types, array &$values): bool {
    $refs = [$types];
    foreach ($values as &$value) $refs[] = &$value;
    return call_user_func_array([$stmt, 'bind_param'], $refs);
}

function normalizeLevel($value): ?int {
    if ($value === null || $value === '' || !is_numeric($value)) return null;
    return max(0, min(10, (int)$value));
}

function normalizeSleep($value): ?string {
    $allowed = ['poor', 'normal', 'good'];
    return in_array($value, $allowed, true) ? $value : null;
}

function normalizeTags($value): ?string {
    if (!is_array($value)) return null;
    $clean = [];
    foreach ($value as $tag) {
        $tag = trim((string)$tag);
        if ($tag !== '' && mb_strlen($tag) <= 40 && !in_array($tag, $clean, true)) $clean[] = $tag;
        if (count($clean) >= 6) break;
    }
    return json_encode($clean, JSON_UNESCAPED_UNICODE);
}

$data = luchik_read_json();
$userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);

$mood = (string)($data['mood'] ?? 'normal');
$content = trim((string)($data['content'] ?? ''));
$allowedMoods = ['great', 'good', 'normal', 'sad', 'anxious', 'tired'];
if (!in_array($mood, $allowedMoods, true)) $mood = 'normal';

if ($content === '') luchik_json(['success' => false, 'message' => 'Заметка не может быть пустой'], 422);
if (mb_strlen($content) > 3000) luchik_json(['success' => false, 'message' => 'Сделайте заметку короче'], 422);

$fields = ['user_id', 'mood', 'content'];
$placeholders = ['?', '?', '?'];
$types = 'iss';
$values = [$userId, $mood, $content];

$optionalColumns = [
    'anxiety_level' => ['type' => 'i', 'value' => normalizeLevel($data['anxiety_level'] ?? null)],
    'energy_level' => ['type' => 'i', 'value' => normalizeLevel($data['energy_level'] ?? null)],
    'sleep_quality' => ['type' => 's', 'value' => normalizeSleep($data['sleep_quality'] ?? null)],
    'tags' => ['type' => 's', 'value' => normalizeTags($data['tags'] ?? [])],
    'important_for_session' => ['type' => 'i', 'value' => !empty($data['important_for_session']) ? 1 : 0],
];

foreach ($optionalColumns as $column => $meta) {
    if (luchik_column_exists($conn, 'notes', $column)) {
        $fields[] = $column;
        $placeholders[] = '?';
        $types .= $meta['type'];
        $values[] = $meta['value'];
    }
}

$sql = 'INSERT INTO notes (`' . implode('`, `', $fields) . '`) VALUES (' . implode(', ', $placeholders) . ')';
$stmt = $conn->prepare($sql);
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось сохранить заметку'], 500);
bindDynamicParams($stmt, $types, $values);

if (!$stmt->execute()) luchik_json(['success' => false, 'message' => 'Ошибка при добавлении заметки'], 500);

luchik_json(['success' => true, 'message' => 'Заметка добавлена', 'note_id' => (int)$conn->insert_id]);
?>
