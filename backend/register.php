<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    luchik_json(['success' => false, 'message' => 'Неверный способ запроса'], 405);
}

require_once __DIR__ . '/database.php';

$data = luchik_read_json();
$name = trim((string)($data['name'] ?? ''));
$email = mb_strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');
$phone = trim((string)($data['phone'] ?? ''));
$role = 'client'; // роль нельзя принимать с фронтенда

if ($name === '' || $email === '' || $password === '') {
    luchik_json(['success' => false, 'message' => 'Заполните все обязательные поля'], 422);
}

if (mb_strlen($name) > 120) {
    luchik_json(['success' => false, 'message' => 'Имя слишком длинное'], 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    luchik_json(['success' => false, 'message' => 'Некорректный email'], 422);
}

if (strlen($password) < 8) {
    luchik_json(['success' => false, 'message' => 'Пароль должен быть не менее 8 символов'], 422);
}

if ($phone !== '' && !preg_match('/^[+\d\s()\-]{7,}$/u', $phone)) {
    luchik_json(['success' => false, 'message' => 'Проверьте номер телефона или оставьте поле пустым'], 422);
}

$checkStmt = $conn->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
if (!$checkStmt) luchik_json(['success' => false, 'message' => 'Не удалось создать кабинет. Попробуйте позже.'], 500);
$checkStmt->bind_param('s', $email);
$checkStmt->execute();
$exists = $checkStmt->get_result()?->fetch_assoc();
$checkStmt->close();

if ($exists) {
    luchik_json(['success' => false, 'message' => 'Пользователь с таким email уже существует'], 409);
}

$hashedPassword = password_hash($password, PASSWORD_DEFAULT);
$stmt = $conn->prepare('INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)');
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не удалось создать кабинет. Попробуйте позже.'], 500);
$stmt->bind_param('sssss', $name, $email, $hashedPassword, $phone, $role);

if (!$stmt->execute()) {
    $duplicateEmail = $stmt->errno === 1062;
    error_log('[register] ' . $stmt->error);
    luchik_json([
        'success' => false,
        'message' => $duplicateEmail ? 'Пользователь с таким email уже существует' : 'Ошибка при регистрации. Попробуйте позже.'
    ], $duplicateEmail ? 409 : 500);
}

$userId = (int)$conn->insert_id;
$stmt->close();

luchik_json([
    'success' => true,
    'message' => 'Регистрация успешна',
    'user' => [
        'id' => $userId,
        'name' => $name,
        'email' => $email,
        'phone' => $phone,
        'role' => $role,
    ],
]);
?>
