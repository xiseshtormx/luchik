<?php
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/database.php';

$userId = luchik_require_auth();
$messageId = isset($_GET['message_id']) ? (int)$_GET['message_id'] : 0;

if ($messageId <= 0) {
    luchik_json(['success' => false, 'message' => 'Файл не найден.'], 404);
}

$stmt = $conn->prepare(
    "SELECT m.id, m.file_url, m.file_name, m.file_mime, m.file_size,
            t.client_user_id, t.specialist_user_id, t.specialist_id
     FROM chat_messages m
     INNER JOIN chat_threads t ON t.id = m.thread_id
     WHERE m.id = ? AND m.message_type = 'file'
     LIMIT 1"
);

if (!$stmt) {
    luchik_json(['success' => false, 'message' => 'Не удалось получить файл.'], 500);
}

$stmt->bind_param('i', $messageId);
$stmt->execute();
$message = $stmt->get_result()?->fetch_assoc();
$stmt->close();

if (!$message) {
    luchik_json(['success' => false, 'message' => 'Файл не найден.'], 404);
}

$canAccess = (int)$message['client_user_id'] === $userId
    || (!empty($message['specialist_user_id']) && (int)$message['specialist_user_id'] === $userId);

if (!$canAccess && !empty($message['specialist_id'])) {
    $accessStmt = $conn->prepare('SELECT id FROM specialists WHERE id = ? AND user_id = ? LIMIT 1');
    if ($accessStmt) {
        $specialistId = (int)$message['specialist_id'];
        $accessStmt->bind_param('ii', $specialistId, $userId);
        $accessStmt->execute();
        $canAccess = (bool)$accessStmt->get_result()?->fetch_assoc();
        $accessStmt->close();
    }
}

if (!$canAccess) {
    luchik_json(['success' => false, 'message' => 'Файл недоступен.'], 403);
}

$storedPath = trim((string)$message['file_url']);
$storageRoots = [
    'storage/chat/' => __DIR__ . '/storage/chat/',
    '/backend/uploads/chat/' => __DIR__ . '/uploads/chat/',
];
$filePath = null;

foreach ($storageRoots as $prefix => $root) {
    if (!str_starts_with($storedPath, $prefix)) continue;

    $relative = ltrim(substr($storedPath, strlen($prefix)), '/\\');
    $resolvedRoot = realpath($root);
    $resolvedFile = realpath($root . $relative);

    if ($resolvedRoot && $resolvedFile && str_starts_with($resolvedFile, $resolvedRoot . DIRECTORY_SEPARATOR)) {
        $filePath = $resolvedFile;
        break;
    }
}

if (!$filePath || !is_file($filePath) || !is_readable($filePath)) {
    luchik_json(['success' => false, 'message' => 'Файл не найден.'], 404);
}

$mime = trim((string)$message['file_mime']) ?: 'application/octet-stream';
$displayName = trim((string)$message['file_name']) ?: basename($filePath);
$displayName = str_replace(["\r", "\n", '"'], '', $displayName);
$disposition = str_starts_with($mime, 'image/') ? 'inline' : 'attachment';

header('Content-Type: ' . $mime);
header('Content-Length: ' . filesize($filePath));
header('Content-Disposition: ' . $disposition . "; filename*=UTF-8''" . rawurlencode($displayName));
header('Cache-Control: private, no-store, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');

readfile($filePath);
exit;
?>
