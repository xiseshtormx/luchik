<?php
require_once __DIR__ . '/cors.php';

if (session_status() === PHP_SESSION_NONE) {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');

    ini_set('session.use_strict_mode', '1');
    session_name('luchik_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function luchik_json(array $payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function luchik_read_json(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function luchik_current_user_id(): int {
    return isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : 0;
}

function luchik_current_user_role(): string {
    return (string)($_SESSION['user_role'] ?? '');
}

function luchik_require_auth(): int {
    $userId = luchik_current_user_id();
    if ($userId <= 0) {
        luchik_json([
            'success' => false,
            'message' => 'Сессия истекла. Войдите в аккаунт ещё раз.'
        ], 401);
    }
    return $userId;
}

function luchik_require_role($roles): int {
    $userId = luchik_require_auth();
    $roles = is_array($roles) ? $roles : [$roles];
    if (!in_array(luchik_current_user_role(), $roles, true)) {
        luchik_json([
            'success' => false,
            'message' => 'Недостаточно прав для этого действия.'
        ], 403);
    }
    return $userId;
}

function luchik_assert_same_user(?int $requestedUserId): int {
    $sessionUserId = luchik_require_auth();
    if ($requestedUserId !== null && $requestedUserId > 0 && $requestedUserId !== $sessionUserId) {
        luchik_json([
            'success' => false,
            'message' => 'Нельзя выполнять действие от имени другого пользователя.'
        ], 403);
    }
    return $sessionUserId;
}

function luchik_table_exists(mysqli $conn, string $table): bool {
    $safe = $conn->real_escape_string($table);
    $result = $conn->query("SHOW TABLES LIKE '{$safe}'");
    return $result && $result->num_rows > 0;
}

function luchik_column_exists(mysqli $conn, string $table, string $column): bool {
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $result = $conn->query("SHOW COLUMNS FROM `{$table}` LIKE '{$column}'");
    return $result && $result->num_rows > 0;
}

function luchik_normalize_avatar(?string $avatar): string {
    $avatar = trim((string)$avatar);
    if ($avatar === '') return '';
    if (preg_match('/^(https?:)?\/\//i', $avatar) || $avatar[0] === '/') return $avatar;
    return '/' . ltrim($avatar, '/');
}
?>
