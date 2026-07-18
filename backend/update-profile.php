<?php
require_once __DIR__ . '/auth.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'message' => 'Неверный способ запроса'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . '/database.php';

function json_response($payload, $status = 200) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function table_columns(mysqli $conn, string $table): array {
    $columns = [];
    $safeTable = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
    $result = $conn->query("SHOW COLUMNS FROM `{$safeTable}`");

    if ($result) {
        while ($row = $result->fetch_assoc()) {
            if (!empty($row['Field'])) {
                $columns[] = $row['Field'];
            }
        }
        $result->close();
    }

    return $columns;
}

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) {
    $data = [];
}

$userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);
$name = trim((string)($data['name'] ?? ''));
$email = mb_strtolower(trim((string)($data['email'] ?? '')));
$phone = trim((string)($data['phone'] ?? ''));

if ($name === '') {
    json_response([
        'success' => false,
        'message' => 'Укажите, как к вам обращаться.'
    ], 422);
}

if (mb_strlen($name) > 120) {
    json_response(['success' => false, 'message' => 'Имя слишком длинное.'], 422);
}

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_response([
        'success' => false,
        'message' => 'Введите корректный email.'
    ], 422);
}

if ($phone !== '' && !preg_match('/^[+\d\s()\-]{7,}$/u', $phone)) {
    json_response([
        'success' => false,
        'message' => 'Проверьте номер телефона или оставьте поле пустым.'
    ], 422);
}

$userColumns = table_columns($conn, 'users');
if (!in_array('id', $userColumns, true)) {
    json_response([
        'success' => false,
        'message' => 'Не удалось обновить профиль. Попробуйте позже.'
    ], 500);
}

$selectFields = ['id'];
foreach (['name', 'email', 'phone', 'role', 'avatar'] as $field) {
    if (in_array($field, $userColumns, true)) {
        $selectFields[] = $field;
    }
}

$sql = 'SELECT ' . implode(', ', array_map(fn($field) => "`{$field}`", $selectFields)) . ' FROM users WHERE id = ? LIMIT 1';
$stmt = $conn->prepare($sql);
if (!$stmt) {
    json_response([
        'success' => false,
        'message' => 'Не удалось обновить профиль. Попробуйте позже.'
    ], 500);
}
$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();
$currentUser = $result ? $result->fetch_assoc() : null;
$stmt->close();

if (!$currentUser) {
    json_response([
        'success' => false,
        'message' => 'Профиль не найден.'
    ], 404);
}

if (in_array('email', $userColumns, true)) {
    $stmt = $conn->prepare('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1');
    if (!$stmt) {
        json_response([
            'success' => false,
            'message' => 'Не удалось проверить email. Попробуйте позже.'
        ], 500);
    }
    $stmt->bind_param('si', $email, $userId);
    $stmt->execute();
    $duplicate = $stmt->get_result();
    $emailTaken = $duplicate && $duplicate->fetch_assoc();
    $stmt->close();

    if ($emailTaken) {
        json_response([
            'success' => false,
            'message' => 'Такой email уже используется другим аккаунтом.'
        ], 409);
    }
}

$updates = [];
$values = [];
$types = '';

if (in_array('name', $userColumns, true)) {
    $updates[] = '`name` = ?';
    $values[] = $name;
    $types .= 's';
}

if (in_array('email', $userColumns, true)) {
    $updates[] = '`email` = ?';
    $values[] = $email;
    $types .= 's';
}

if (in_array('phone', $userColumns, true)) {
    $updates[] = '`phone` = ?';
    $values[] = $phone;
    $types .= 's';
}

if (!$updates) {
    json_response([
        'success' => false,
        'message' => 'В профиле нет доступных полей для обновления.'
    ], 500);
}

$types .= 'i';
$values[] = $userId;

$sql = 'UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?';
$stmt = $conn->prepare($sql);
if (!$stmt) {
    json_response([
        'success' => false,
        'message' => 'Не удалось сохранить изменения. Попробуйте позже.'
    ], 500);
}
$stmt->bind_param($types, ...$values);
$updated = $stmt->execute();
$stmt->close();

if (!$updated) {
    json_response([
        'success' => false,
        'message' => 'Не удалось сохранить изменения. Попробуйте позже.'
    ], 500);
}

// Если аккаунт специалиста связан с анкетой, синхронизируем базовые публичные данные.
$specialistColumns = table_columns($conn, 'specialists');
if ($specialistColumns) {
    $specialistUpdates = [];
    $specialistValues = [];
    $specialistTypes = '';

    foreach (['name', 'full_name'] as $nameField) {
        if (in_array($nameField, $specialistColumns, true)) {
            $specialistUpdates[] = "`{$nameField}` = ?";
            $specialistValues[] = $name;
            $specialistTypes .= 's';
            break;
        }
    }

    if (in_array('email', $specialistColumns, true)) {
        $specialistUpdates[] = '`email` = ?';
        $specialistValues[] = $email;
        $specialistTypes .= 's';
    }

    if (in_array('phone', $specialistColumns, true)) {
        $specialistUpdates[] = '`phone` = ?';
        $specialistValues[] = $phone;
        $specialistTypes .= 's';
    }

    if ($specialistUpdates) {
        if (in_array('user_id', $specialistColumns, true)) {
            $specialistTypes .= 'i';
            $specialistValues[] = $userId;
            $specialistSql = 'UPDATE specialists SET ' . implode(', ', $specialistUpdates) . ' WHERE user_id = ?';
        } elseif (in_array('email', $specialistColumns, true) && !empty($currentUser['email'])) {
            $specialistTypes .= 's';
            $specialistValues[] = (string)$currentUser['email'];
            $specialistSql = 'UPDATE specialists SET ' . implode(', ', $specialistUpdates) . ' WHERE email = ?';
        } else {
            $specialistSql = null;
        }

        if ($specialistSql) {
            $stmt = $conn->prepare($specialistSql);
            if ($stmt) {
                $stmt->bind_param($specialistTypes, ...$specialistValues);
                $stmt->execute();
                $stmt->close();
            }
        }
    }
}

$role = $currentUser['role'] ?? ($_SESSION['user_role'] ?? 'client');
$avatar = trim((string)($currentUser['avatar'] ?? ''));
if ($avatar !== '' && !preg_match('/^(https?:)?\/\//i', $avatar) && $avatar[0] !== '/') {
    $avatar = '/' . $avatar;
}

$_SESSION['user_id'] = $userId;
$_SESSION['user_name'] = $name;
$_SESSION['user_email'] = $email;
$_SESSION['user_role'] = $role;
if ($avatar !== '') {
    $_SESSION['user_avatar'] = $avatar;
}

json_response([
    'success' => true,
    'message' => 'Данные профиля обновлены.',
    'user' => [
        'id' => $userId,
        'name' => $name,
        'email' => $email,
        'phone' => $phone,
        'role' => $role,
        'avatar' => $avatar !== '' ? $avatar : null,
    ]
]);
