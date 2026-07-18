<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

$connectionFiles = [__DIR__ . '/database.php', __DIR__ . '/db.php', __DIR__ . '/config.php'];
foreach ($connectionFiles as $file) {
    if (file_exists($file)) {
        require_once $file;
        break;
    }
}

if (!isset($conn) && isset($mysqli)) {
    $conn = $mysqli;
}

function respond($payload, $status = 200) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if (!isset($conn) || !($conn instanceof mysqli)) {
    respond(['success' => false, 'message' => 'Не удалось подключиться к сервису сообщений.'], 500);
}

$conn->set_charset('utf8mb4');

function tableExists(mysqli $conn, string $table): bool {
    $safe = $conn->real_escape_string($table);
    $result = $conn->query("SHOW TABLES LIKE '{$safe}'");
    return $result && $result->num_rows > 0;
}

function tableColumns(mysqli $conn, string $table): array {
    static $cache = [];
    if (isset($cache[$table])) return $cache[$table];

    if (!tableExists($conn, $table)) {
        $cache[$table] = [];
        return [];
    }

    $columns = [];
    $result = $conn->query("SHOW COLUMNS FROM `{$table}`");
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $columns[] = $row['Field'];
        }
    }

    $cache[$table] = $columns;
    return $columns;
}

function hasColumn(mysqli $conn, string $table, string $column): bool {
    return in_array($column, tableColumns($conn, $table), true);
}

function firstExistingColumn(mysqli $conn, string $table, array $columns): ?string {
    foreach ($columns as $column) {
        if (hasColumn($conn, $table, $column)) return $column;
    }
    return null;
}

function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function getCurrentUserId(): int {
    return luchik_current_user_id();
}

function getUser(mysqli $conn, int $userId): ?array {
    if ($userId <= 0 || !tableExists($conn, 'users')) return null;
    $stmt = $conn->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
    if (!$stmt) return null;
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    return $result ? $result->fetch_assoc() : null;
}

function resolveSpecialistUserId(mysqli $conn, ?int $specialistId): ?int {
    if (!$specialistId || !tableExists($conn, 'specialists')) return null;
    if (!hasColumn($conn, 'specialists', 'user_id')) return null;

    $stmt = $conn->prepare("SELECT user_id FROM specialists WHERE id = ? LIMIT 1");
    if (!$stmt) return null;
    $stmt->bind_param('i', $specialistId);
    $stmt->execute();
    $row = $stmt->get_result()?->fetch_assoc();
    return $row && !empty($row['user_id']) ? (int)$row['user_id'] : null;
}

function getSpecialistIdsForUser(mysqli $conn, int $userId, string $email = ''): array {
    if (!tableExists($conn, 'specialists')) return [];

    $ids = [];

    if (hasColumn($conn, 'specialists', 'user_id')) {
        $stmt = $conn->prepare("SELECT id FROM specialists WHERE user_id = ?");
        if ($stmt) {
            $stmt->bind_param('i', $userId);
            $stmt->execute();
            $result = $stmt->get_result();
            while ($row = $result->fetch_assoc()) $ids[] = (int)$row['id'];
        }
    }

    $emailColumn = firstExistingColumn($conn, 'specialists', ['email', 'specialist_email']);
    if ($email && $emailColumn) {
        $stmt = $conn->prepare("SELECT id FROM specialists WHERE `{$emailColumn}` = ?");
        if ($stmt) {
            $stmt->bind_param('s', $email);
            $stmt->execute();
            $result = $stmt->get_result();
            while ($row = $result->fetch_assoc()) $ids[] = (int)$row['id'];
        }
    }

    return array_values(array_unique(array_filter($ids)));
}

function threadExists(mysqli $conn, int $clientUserId, ?int $specialistId, ?int $appointmentId): bool {
    $query = "SELECT id FROM chat_threads WHERE client_user_id = ?";
    $types = 'i';
    $values = [$clientUserId];

    if ($appointmentId) {
        $query .= " AND appointment_id = ?";
        $types .= 'i';
        $values[] = $appointmentId;
    } elseif ($specialistId) {
        $query .= " AND specialist_id = ? AND appointment_id IS NULL";
        $types .= 'i';
        $values[] = $specialistId;
    } else {
        return false;
    }

    $query .= " LIMIT 1";
    $stmt = $conn->prepare($query);
    if (!$stmt) return false;
    $stmt->bind_param($types, ...$values);
    $stmt->execute();
    return (bool)$stmt->get_result()?->fetch_assoc();
}

function createThread(mysqli $conn, int $clientUserId, ?int $specialistId, ?int $appointmentId): void {
    if ($clientUserId <= 0 || (!$specialistId && !$appointmentId)) return;
    if (threadExists($conn, $clientUserId, $specialistId, $appointmentId)) return;

    $specialistUserId = resolveSpecialistUserId($conn, $specialistId);
    $stmt = $conn->prepare("INSERT INTO chat_threads (client_user_id, specialist_user_id, specialist_id, appointment_id) VALUES (?, ?, ?, ?)");
    if (!$stmt) return;
    $stmt->bind_param('iiii', $clientUserId, $specialistUserId, $specialistId, $appointmentId);
    $stmt->execute();
}

function syncThreadsFromAppointments(mysqli $conn, int $userId, string $role, string $email = ''): void {
    if (!tableExists($conn, 'appointments')) return;

    $columns = tableColumns($conn, 'appointments');
    $clientColumn = firstExistingColumn($conn, 'appointments', ['user_id', 'client_id', 'patient_id']);
    $specialistColumn = firstExistingColumn($conn, 'appointments', ['specialist_id', 'psychologist_id']);
    if (!$clientColumn || !$specialistColumn) return;

    $idColumn = in_array('id', $columns, true) ? 'id' : null;
    if (!$idColumn) return;

    if ($role === 'specialist') {
        $specialistIds = getSpecialistIdsForUser($conn, $userId, $email);
        if (!$specialistIds) return;
        $in = implode(',', array_map('intval', $specialistIds));
        $result = $conn->query("SELECT * FROM appointments WHERE `{$specialistColumn}` IN ({$in})");
    } else {
        $stmt = $conn->prepare("SELECT * FROM appointments WHERE `{$clientColumn}` = ?");
        if (!$stmt) return;
        $stmt->bind_param('i', $userId);
        $stmt->execute();
        $result = $stmt->get_result();
    }

    if (!$result) return;

    while ($appointment = $result->fetch_assoc()) {
        $clientUserId = (int)($appointment[$clientColumn] ?? 0);
        $specialistId = (int)($appointment[$specialistColumn] ?? 0);
        $appointmentId = (int)($appointment[$idColumn] ?? 0);
        createThread($conn, $clientUserId, $specialistId ?: null, $appointmentId ?: null);
    }
}

function canAccessThread(mysqli $conn, int $threadId, int $userId, string $role = '', string $email = ''): bool {
    if ($userId <= 0 || $threadId <= 0) return false;

    $stmt = $conn->prepare("SELECT * FROM chat_threads WHERE id = ? LIMIT 1");
    if (!$stmt) return false;
    $stmt->bind_param('i', $threadId);
    $stmt->execute();
    $thread = $stmt->get_result()?->fetch_assoc();
    if (!$thread) return false;

    if ((int)$thread['client_user_id'] === $userId) return true;
    if (!empty($thread['specialist_user_id']) && (int)$thread['specialist_user_id'] === $userId) return true;

    $specialistIds = getSpecialistIdsForUser($conn, $userId, $email);
    return !empty($thread['specialist_id']) && in_array((int)$thread['specialist_id'], $specialistIds, true);
}

function getUserPublic(mysqli $conn, ?int $userId): array {
    if (!$userId || !tableExists($conn, 'users')) return [];
    $stmt = $conn->prepare("SELECT id, name, email, avatar, role FROM users WHERE id = ? LIMIT 1");
    if (!$stmt) return [];
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    return $stmt->get_result()?->fetch_assoc() ?: [];
}

function getSpecialistPublic(mysqli $conn, ?int $specialistId): array {
    if (!$specialistId || !tableExists($conn, 'specialists')) return [];
    $columns = tableColumns($conn, 'specialists');
    $select = ['id'];
    foreach (['name', 'full_name', 'specialization', 'specialty', 'photo', 'avatar', 'image', 'user_id'] as $column) {
        if (in_array($column, $columns, true)) $select[] = "`{$column}`";
    }
    $sql = 'SELECT ' . implode(',', $select) . ' FROM specialists WHERE id = ? LIMIT 1';
    $stmt = $conn->prepare($sql);
    if (!$stmt) return [];
    $stmt->bind_param('i', $specialistId);
    $stmt->execute();
    return $stmt->get_result()?->fetch_assoc() ?: [];
}

function getAppointmentPublic(mysqli $conn, ?int $appointmentId): array {
    if (!$appointmentId || !tableExists($conn, 'appointments')) return [];
    $stmt = $conn->prepare("SELECT * FROM appointments WHERE id = ? LIMIT 1");
    if (!$stmt) return [];
    $stmt->bind_param('i', $appointmentId);
    $stmt->execute();
    return $stmt->get_result()?->fetch_assoc() ?: [];
}

function getServicePublic(mysqli $conn, ?int $serviceId): array {
    if (!$serviceId || !tableExists($conn, 'services')) return [];
    $columns = tableColumns($conn, 'services');
    $select = ['id'];
    foreach (['name', 'title', 'price', 'cost', 'duration', 'duration_minutes'] as $column) {
        if (in_array($column, $columns, true)) $select[] = "`{$column}`";
    }
    $sql = 'SELECT ' . implode(',', $select) . ' FROM services WHERE id = ? LIMIT 1';
    $stmt = $conn->prepare($sql);
    if (!$stmt) return [];
    $stmt->bind_param('i', $serviceId);
    $stmt->execute();
    return $stmt->get_result()?->fetch_assoc() ?: [];
}

function appointmentStatusLabel(string $status): string {
    $labels = [
        'pending' => 'Ожидает',
        'confirmed' => 'Подтверждена',
        'completed' => 'Завершена',
        'cancelled' => 'Отменена',
    ];
    return $labels[$status] ?? $labels['pending'];
}

function getLastMessage(mysqli $conn, int $threadId): array {
    $stmt = $conn->prepare("SELECT * FROM chat_messages WHERE thread_id = ? ORDER BY created_at DESC, id DESC LIMIT 1");
    if (!$stmt) return [];
    $stmt->bind_param('i', $threadId);
    $stmt->execute();
    return $stmt->get_result()?->fetch_assoc() ?: [];
}

function messagePreview(array $message): string {
    if (!$message) return 'Диалог готов к общению';
    if (($message['message_type'] ?? '') === 'sticker') return 'Стикер: ' . ($message['body'] ?: 'эмоция');
    if (($message['message_type'] ?? '') === 'file') return 'Файл: ' . ($message['file_name'] ?: 'вложение');
    $text = trim((string)($message['body'] ?? ''));
    if (mb_strlen($text) > 72) return mb_substr($text, 0, 72) . '…';
    return $text ?: 'Сообщение';
}

function threadsAction(mysqli $conn): void {
    $userId = luchik_assert_same_user(isset($_GET['user_id']) ? (int)$_GET['user_id'] : null);
    $user = getUser($conn, $userId);
    if (!$user) respond(['success' => false, 'message' => 'Войдите, чтобы открыть сообщения.'], 401);
    $role = $user['role'] ?? 'client';
    $email = $user['email'] ?? '';

    syncThreadsFromAppointments($conn, $userId, $role, $email);

    $threads = [];

    if ($role === 'specialist') {
        $specialistIds = getSpecialistIdsForUser($conn, $userId, $email);
        $conditions = ["specialist_user_id = ?"];
        $params = [$userId];
        $types = 'i';
        if ($specialistIds) {
            $conditions[] = 'specialist_id IN (' . implode(',', array_map('intval', $specialistIds)) . ')';
        }
        $sql = "SELECT * FROM chat_threads WHERE " . implode(' OR ', $conditions) . " ORDER BY COALESCE(last_message_at, updated_at, created_at) DESC";
        $stmt = $conn->prepare($sql);
        if (!$stmt) respond(['success' => false, 'message' => 'Не удалось получить список диалогов.'], 500);
        $stmt->bind_param($types, ...$params);
    } else {
        $stmt = $conn->prepare("SELECT * FROM chat_threads WHERE client_user_id = ? ORDER BY COALESCE(last_message_at, updated_at, created_at) DESC");
        if (!$stmt) respond(['success' => false, 'message' => 'Не удалось получить список диалогов.'], 500);
        $stmt->bind_param('i', $userId);
    }

    $stmt->execute();
    $result = $stmt->get_result();

    while ($thread = $result->fetch_assoc()) {
        $client = getUserPublic($conn, (int)$thread['client_user_id']);
        $specialist = getSpecialistPublic($conn, $thread['specialist_id'] ? (int)$thread['specialist_id'] : null);
        $specialistUser = !empty($thread['specialist_user_id']) ? getUserPublic($conn, (int)$thread['specialist_user_id']) : [];
        $appointment = getAppointmentPublic($conn, !empty($thread['appointment_id']) ? (int)$thread['appointment_id'] : null);
        $service = getServicePublic($conn, !empty($appointment['service_id']) ? (int)$appointment['service_id'] : null);
        $last = getLastMessage($conn, (int)$thread['id']);

        $isSpecialistView = $role === 'specialist';
        $specialistName = $specialist['name'] ?? $specialist['full_name'] ?? $specialistUser['name'] ?? 'Специалист';
        $specialistAvatar = $specialist['photo'] ?? $specialist['avatar'] ?? $specialist['image'] ?? $specialistUser['avatar'] ?? '';
        $specialistSubtitle = $specialist['specialization'] ?? $specialist['specialty'] ?? 'Психолог';
        $clientName = $client['name'] ?? 'Клиент';
        $clientAvatar = $client['avatar'] ?? '';
        $status = $appointment['status'] ?? 'pending';
        $serviceName = $service['name'] ?? $service['title'] ?? 'Индивидуальная консультация';
        $price = $service['price'] ?? $service['cost'] ?? $specialist['price_per_hour'] ?? 0;

        $threads[] = [
            'id' => (int)$thread['id'],
            'client_user_id' => (int)$thread['client_user_id'],
            'specialist_user_id' => $thread['specialist_user_id'] ? (int)$thread['specialist_user_id'] : null,
            'specialist_id' => $thread['specialist_id'] ? (int)$thread['specialist_id'] : null,
            'appointment_id' => $thread['appointment_id'] ? (int)$thread['appointment_id'] : null,
            'title' => $isSpecialistView ? $clientName : $specialistName,
            'subtitle' => $isSpecialistView ? ($client['email'] ?? 'Клиент') : $specialistSubtitle,
            'avatar' => $isSpecialistView ? $clientAvatar : $specialistAvatar,
            'companion_email' => $isSpecialistView ? ($client['email'] ?? '') : ($specialistUser['email'] ?? ''),
            'companion_role' => $isSpecialistView ? 'client' : 'specialist',
            'service_name' => $serviceName,
            'price' => (int)$price,
            'status' => $status,
            'status_label' => appointmentStatusLabel((string)$status),
            'appointment_date' => $appointment['appointment_date'] ?? '',
            'appointment_time' => $appointment['appointment_time'] ?? '',
            'appointment_notes' => $appointment['notes'] ?? '',
            'created_at' => $appointment['created_at'] ?? $thread['created_at'],
            'last_message' => messagePreview($last),
            'last_message_at' => $last['created_at'] ?? $thread['last_message_at'] ?? $thread['created_at'],
            'unread_count' => 0,
        ];
    }

    respond(['success' => true, 'threads' => $threads]);
}

function messagesAction(mysqli $conn): void {
    $threadId = (int)($_GET['thread_id'] ?? 0);
    $userId = luchik_assert_same_user(isset($_GET['user_id']) ? (int)$_GET['user_id'] : null);
    $user = getUser($conn, $userId);
    if (!$user || !canAccessThread($conn, $threadId, $userId, $user['role'] ?? '', $user['email'] ?? '')) {
        respond(['success' => false, 'message' => 'Диалог недоступен.'], 403);
    }

    $stmt = $conn->prepare("SELECT * FROM chat_messages WHERE thread_id = ? ORDER BY created_at ASC, id ASC");
    if (!$stmt) respond(['success' => false, 'message' => 'Не удалось получить переписку.'], 500);
    $stmt->bind_param('i', $threadId);
    $stmt->execute();
    $result = $stmt->get_result();

    $messages = [];
    while ($row = $result->fetch_assoc()) {
        if (($row['message_type'] ?? '') === 'file') {
            $row['file_url'] = '/backend/download-chat-file.php?message_id=' . (int)$row['id'];
        }
        $messages[] = $row;
    }

    respond(['success' => true, 'messages' => $messages]);
}

function sendAction(mysqli $conn): void {
    $data = getJsonBody();
    $userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);
    $threadId = (int)($data['thread_id'] ?? 0);
    $messageType = $data['message_type'] ?? 'text';
    $body = trim((string)($data['body'] ?? ''));
    $stickerKey = trim((string)($data['sticker_key'] ?? ''));

    $user = getUser($conn, $userId);
    if (!$user || !canAccessThread($conn, $threadId, $userId, $user['role'] ?? '', $user['email'] ?? '')) {
        respond(['success' => false, 'message' => 'Диалог недоступен.'], 403);
    }

    if (!in_array($messageType, ['text', 'sticker'], true)) {
        respond(['success' => false, 'message' => 'Неподдерживаемый тип сообщения.'], 400);
    }

    if ($messageType === 'text' && $body === '') {
        respond(['success' => false, 'message' => 'Введите сообщение.'], 400);
    }

    if ($messageType === 'sticker' && $stickerKey === '') {
        respond(['success' => false, 'message' => 'Выберите стикер.'], 400);
    }

    $stmt = $conn->prepare("INSERT INTO chat_messages (thread_id, sender_user_id, message_type, body, sticker_key) VALUES (?, ?, ?, ?, ?)");
    if (!$stmt) respond(['success' => false, 'message' => 'Не удалось отправить сообщение.'], 500);
    $stmt->bind_param('iisss', $threadId, $userId, $messageType, $body, $stickerKey);
    $stmt->execute();

    $conn->query("UPDATE chat_threads SET last_message_at = NOW() WHERE id = " . (int)$threadId);

    respond(['success' => true, 'message_id' => $conn->insert_id]);
}

function uploadAction(mysqli $conn): void {
    $userId = luchik_assert_same_user(isset($_POST['user_id']) ? (int)$_POST['user_id'] : null);
    $threadId = (int)($_POST['thread_id'] ?? 0);
    $user = getUser($conn, $userId);

    if (!$user || !canAccessThread($conn, $threadId, $userId, $user['role'] ?? '', $user['email'] ?? '')) {
        respond(['success' => false, 'message' => 'Диалог недоступен.'], 403);
    }

    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        respond(['success' => false, 'message' => 'Файл не был загружен.'], 400);
    }

    $file = $_FILES['file'];
    if ((int)$file['size'] <= 0 || (int)$file['size'] > 8 * 1024 * 1024) {
        respond(['success' => false, 'message' => 'Файл должен быть не больше 8 МБ.'], 400);
    }

    $allowedTypes = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'application/pdf' => 'pdf',
        'text/plain' => 'txt',
        'application/rtf' => 'rtf',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
    ];

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($file['tmp_name']);
    if (!array_key_exists($mime, $allowedTypes)) {
        respond(['success' => false, 'message' => 'Этот формат файла пока не поддерживается.'], 400);
    }

    $extension = $allowedTypes[$mime];
    $safeName = bin2hex(random_bytes(16)) . ".{$extension}";
    $relativePath = 'storage/chat/' . date('Y/m') . '/' . $safeName;
    $folder = __DIR__ . '/storage/chat/' . date('Y/m');
    if (!is_dir($folder) && !mkdir($folder, 0775, true)) {
        respond(['success' => false, 'message' => 'Не удалось подготовить папку для файла.'], 500);
    }

    $target = $folder . '/' . $safeName;
    if (!move_uploaded_file($file['tmp_name'], $target)) {
        respond(['success' => false, 'message' => 'Не удалось сохранить файл.'], 500);
    }

    $originalName = basename(str_replace('\\', '/', (string)$file['name']));
    $originalName = preg_replace('/[\x00-\x1F\x7F]+/u', '', $originalName) ?: 'Файл';
    $originalName = mb_substr($originalName, 0, 240);
    $size = (int)$file['size'];
    $body = 'Файл';
    $messageType = 'file';

    $stmt = $conn->prepare("INSERT INTO chat_messages (thread_id, sender_user_id, message_type, body, file_url, file_name, file_mime, file_size) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    if (!$stmt) {
        @unlink($target);
        respond(['success' => false, 'message' => 'Не удалось сохранить сообщение с файлом.'], 500);
    }
    $stmt->bind_param('iisssssi', $threadId, $userId, $messageType, $body, $relativePath, $originalName, $mime, $size);
    if (!$stmt->execute()) {
        @unlink($target);
        respond(['success' => false, 'message' => 'Не удалось сохранить сообщение с файлом.'], 500);
    }

    $messageId = (int)$conn->insert_id;
    $stmt->close();

    $conn->query("UPDATE chat_threads SET last_message_at = NOW() WHERE id = " . (int)$threadId);

    respond([
        'success' => true,
        'message_id' => $messageId,
        'file_url' => '/backend/download-chat-file.php?message_id=' . $messageId,
    ]);
}

$action = $_GET['action'] ?? 'threads';

switch ($action) {
    case 'threads':
        threadsAction($conn);
        break;
    case 'messages':
        messagesAction($conn);
        break;
    case 'send':
        sendAction($conn);
        break;
    case 'upload':
        uploadAction($conn);
        break;
    default:
        respond(['success' => false, 'message' => 'Неизвестное действие.'], 404);
}
