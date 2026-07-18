<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

$userId = luchik_current_user_id();
if ($userId <= 0) {
    luchik_json(['success' => false, 'authenticated' => false], 401);
}

require_once __DIR__ . '/database.php';
$columns = ['id', 'name', 'email', 'role', 'avatar'];
if (luchik_column_exists($conn, 'users', 'phone')) $columns[] = 'phone';
if (luchik_column_exists($conn, 'users', 'is_blocked')) $columns[] = 'is_blocked';
$stmt = $conn->prepare('SELECT ' . implode(', ', $columns) . ' FROM users WHERE id = ? LIMIT 1');
if (!$stmt) luchik_json(['success' => false, 'authenticated' => false], 500);
$stmt->bind_param('i', $userId);
$stmt->execute();
$user = $stmt->get_result()?->fetch_assoc();
$stmt->close();

if (!$user || !empty($user['is_blocked'])) {
    $_SESSION = [];
    session_destroy();
    luchik_json(['success' => false, 'authenticated' => false], 401);
}

$_SESSION['user_role'] = (string)$user['role'];
$_SESSION['user_name'] = (string)$user['name'];
$_SESSION['user_email'] = (string)$user['email'];

$presenceUpdates = [];
if (luchik_column_exists($conn, 'users', 'last_seen')) $presenceUpdates[] = 'last_seen = NOW()';
if (luchik_column_exists($conn, 'users', 'is_online')) $presenceUpdates[] = 'is_online = 1';
if ($presenceUpdates) $conn->query('UPDATE users SET ' . implode(', ', $presenceUpdates) . ' WHERE id = ' . (int)$userId);

luchik_json([
    'success' => true,
    'authenticated' => true,
    'user' => [
        'id' => (int)$user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'phone' => $user['phone'] ?? '',
        'role' => $user['role'],
        'avatar' => luchik_normalize_avatar($user['avatar'] ?? '') ?: null,
    ],
]);
?>
