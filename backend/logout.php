<?php
require_once __DIR__ . '/auth.php';
$userId = luchik_current_user_id();
if ($userId > 0) {
    require_once __DIR__ . '/database.php';
    $updates = [];
    if (luchik_column_exists($conn, 'users', 'is_online')) $updates[] = 'is_online = 0';
    if (luchik_column_exists($conn, 'users', 'last_seen')) $updates[] = 'last_seen = NOW()';
    if ($updates) $conn->query('UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ' . (int)$userId);
}
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
}
session_destroy();
luchik_json(['success' => true, 'message' => 'Вы вышли из аккаунта']);
?>
