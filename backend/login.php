<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
}

require_once __DIR__ . '/database.php';

const LOGIN_ATTEMPT_LIMIT = 8;
const LOGIN_ATTEMPT_WINDOW_MINUTES = 15;

function isLoginRateLimited(mysqli $conn, string $emailHash, string $ipHash): bool {
    if (!luchik_table_exists($conn, 'login_attempts')) return false;

    $stmt = $conn->prepare(
        'SELECT COUNT(*) AS attempts FROM login_attempts '
        . 'WHERE email_hash = ? AND ip_hash = ? '
        . 'AND attempted_at >= NOW() - INTERVAL ' . LOGIN_ATTEMPT_WINDOW_MINUTES . ' MINUTE'
    );
    if (!$stmt) return false;

    $stmt->bind_param('ss', $emailHash, $ipHash);
    $stmt->execute();
    $attempts = (int)($stmt->get_result()?->fetch_assoc()['attempts'] ?? 0);
    $stmt->close();

    return $attempts >= LOGIN_ATTEMPT_LIMIT;
}

function recordLoginFailure(mysqli $conn, string $emailHash, string $ipHash): void {
    if (!luchik_table_exists($conn, 'login_attempts')) return;

    if (random_int(1, 20) === 1) {
        $conn->query('DELETE FROM login_attempts WHERE attempted_at < NOW() - INTERVAL 1 DAY');
    }

    $stmt = $conn->prepare('INSERT INTO login_attempts (email_hash, ip_hash) VALUES (?, ?)');
    if (!$stmt) return;
    $stmt->bind_param('ss', $emailHash, $ipHash);
    $stmt->execute();
    $stmt->close();
}

function clearLoginFailures(mysqli $conn, string $emailHash, string $ipHash): void {
    if (!luchik_table_exists($conn, 'login_attempts')) return;

    $stmt = $conn->prepare('DELETE FROM login_attempts WHERE email_hash = ? AND ip_hash = ?');
    if (!$stmt) return;
    $stmt->bind_param('ss', $emailHash, $ipHash);
    $stmt->execute();
    $stmt->close();
}

$data = luchik_read_json();
$email = mb_strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    luchik_json(['success' => false, 'message' => 'Заполните email и пароль'], 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    luchik_json(['success' => false, 'message' => 'Проверьте корректность email'], 422);
}

$emailHash = hash('sha256', $email);
$ipHash = hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));

if (isLoginRateLimited($conn, $emailHash, $ipHash)) {
    header('Retry-After: ' . (LOGIN_ATTEMPT_WINDOW_MINUTES * 60));
    luchik_json([
        'success' => false,
        'message' => 'Слишком много попыток входа. Попробуйте снова через 15 минут.',
    ], 429);
}

$columns = ['id', 'name', 'email', 'password', 'role'];
if (luchik_column_exists($conn, 'users', 'avatar')) $columns[] = 'avatar';
if (luchik_column_exists($conn, 'users', 'phone')) $columns[] = 'phone';
if (luchik_column_exists($conn, 'users', 'is_blocked')) $columns[] = 'is_blocked';

$sql = 'SELECT ' . implode(', ', array_map(fn($c) => "`{$c}`", $columns)) . ' FROM users WHERE email = ? LIMIT 1';
$stmt = $conn->prepare($sql);
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось войти. Попробуйте позже.'], 500);

$stmt->bind_param('s', $email);
$stmt->execute();
$user = $stmt->get_result()?->fetch_assoc();
$stmt->close();

$passwordHash = (string)($user['password'] ?? '$2y$10$utvlCHXJml6SxDgLE44u7uIensSRRHNKGP75WOezZD8PSEtJKB9/W');
$passwordMatches = password_verify($password, $passwordHash);

if (!$user || !$passwordMatches) {
    recordLoginFailure($conn, $emailHash, $ipHash);
    usleep(random_int(120000, 220000));
    luchik_json(['success' => false, 'message' => 'Проверьте email и пароль. Возможно, в данных есть ошибка.'], 401);
}

if (isset($user['is_blocked']) && (int)$user['is_blocked'] === 1) {
    luchik_json(['success' => false, 'message' => 'Аккаунт временно ограничен. Обратитесь к администратору.'], 403);
}

clearLoginFailures($conn, $emailHash, $ipHash);

session_regenerate_id(true);
$_SESSION['user_id'] = (int)$user['id'];
$_SESSION['user_role'] = (string)$user['role'];
$_SESSION['user_name'] = (string)$user['name'];
$_SESSION['user_email'] = (string)$user['email'];

$presenceUpdates = [];
if (luchik_column_exists($conn, 'users', 'last_seen')) $presenceUpdates[] = 'last_seen = NOW()';
if (luchik_column_exists($conn, 'users', 'is_online')) $presenceUpdates[] = 'is_online = 1';
if ($presenceUpdates) $conn->query('UPDATE users SET ' . implode(', ', $presenceUpdates) . ' WHERE id = ' . (int)$user['id']);

$avatar = luchik_normalize_avatar($user['avatar'] ?? '');
if ($avatar !== '') $_SESSION['user_avatar'] = $avatar;

luchik_json([
    'success' => true,
    'user' => [
        'id' => (int)$user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'phone' => $user['phone'] ?? '',
        'role' => $user['role'],
        'avatar' => $avatar !== '' ? $avatar : null,
    ]
]);
?>
