<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') luchik_json(['success' => false, 'message' => 'Не получилось обновить фото. Попробуйте ещё раз.'], 405);

$userId = luchik_assert_same_user(isset($_POST['user_id']) ? (int)$_POST['user_id'] : null);

if (!isset($_FILES['avatar']) || $_FILES['avatar']['error'] !== UPLOAD_ERR_OK) {
    luchik_json(['success' => false, 'message' => 'Не получилось загрузить изображение. Попробуйте выбрать другой файл.'], 400);
}

$file = $_FILES['avatar'];
if ((int)$file['size'] > 2 * 1024 * 1024) luchik_json(['success' => false, 'message' => 'Выберите изображение до 2 МБ.'], 422);

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mimeType = $finfo->file($file['tmp_name']);
$allowedTypes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
if (!array_key_exists($mimeType, $allowedTypes)) {
    luchik_json(['success' => false, 'message' => 'Подойдёт изображение в формате JPEG, PNG или WEBP.'], 422);
}

$imageSize = @getimagesize($file['tmp_name']);
if (!$imageSize || $imageSize[0] < 80 || $imageSize[1] < 80 || $imageSize[0] > 5000 || $imageSize[1] > 5000) {
    luchik_json(['success' => false, 'message' => 'Выберите изображение от 80×80 до 5000×5000 пикселей.'], 422);
}

$uploadDir = dirname(__DIR__) . '/uploads/avatars';
if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
    luchik_json(['success' => false, 'message' => 'Не получилось сохранить изображение. Попробуйте позже.'], 500);
}

$extension = $allowedTypes[$mimeType];
$filename = 'avatar_' . $userId . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extension;
$uploadPath = $uploadDir . '/' . $filename;
if (!move_uploaded_file($file['tmp_name'], $uploadPath)) {
    luchik_json(['success' => false, 'message' => 'Не получилось сохранить изображение. Попробуйте ещё раз.'], 500);
}

require_once __DIR__ . '/database.php';
$avatarUrl = '/uploads/avatars/' . $filename;
$stmt = $conn->prepare('UPDATE users SET avatar = ? WHERE id = ?');
if (!$stmt) luchik_json(['success' => false, 'message' => 'Не получилось обновить фото. Попробуйте позже.'], 500);
$stmt->bind_param('si', $avatarUrl, $userId);
if (!$stmt->execute()) luchik_json(['success' => false, 'message' => 'Не получилось обновить фото. Попробуйте позже.'], 500);

$_SESSION['user_avatar'] = $avatarUrl;
luchik_json(['success' => true, 'message' => 'Фото профиля обновлено.', 'avatar' => $avatarUrl]);
?>
