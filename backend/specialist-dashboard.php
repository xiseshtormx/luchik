<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

mysqli_report(MYSQLI_REPORT_OFF);
require_once 'database.php';

function respond(array $payload, int $code = 200): void {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJson(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function tableExists(mysqli $conn, string $table): bool {
    $table = $conn->real_escape_string($table);
    $result = $conn->query("SHOW TABLES LIKE '{$table}'");
    return $result && $result->num_rows > 0;
}

function columnExists(mysqli $conn, string $table, string $column): bool {
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $result = $conn->query("SHOW COLUMNS FROM `{$table}` LIKE '{$column}'");
    return $result && $result->num_rows > 0;
}

function normalizeAvatar(?string $avatar): string {
    $avatar = trim((string)$avatar);
    return $avatar !== '' ? $avatar : '';
}

function getSpecialistContext(mysqli $conn, int $userId): array {
    if ($userId <= 0) {
        respond(['success' => false, 'message' => 'Войдите в аккаунт специалиста'], 401);
    }

    $stmt = $conn->prepare("SELECT id, name, email, role, avatar FROM users WHERE id = ? LIMIT 1");
    if (!$stmt) respond(['success' => false, 'message' => 'Не получилось проверить профиль'], 500);
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user || ($user['role'] ?? '') !== 'specialist') {
        respond(['success' => false, 'message' => 'Этот раздел доступен специалистам'], 403);
    }

    $specialistProfileId = $userId;
    if (tableExists($conn, 'specialists')) {
        $specialistStmt = $conn->prepare("SELECT id FROM specialists WHERE user_id = ? LIMIT 1");
        if ($specialistStmt) {
            $specialistStmt->bind_param('i', $userId);
            $specialistStmt->execute();
            $specialistRow = $specialistStmt->get_result()->fetch_assoc();
            if ($specialistRow && isset($specialistRow['id'])) {
                $specialistProfileId = (int)$specialistRow['id'];
            }
            $specialistStmt->close();
        }
    }

    return [
        'user' => $user,
        'user_id' => $userId,
        'specialist_profile_id' => $specialistProfileId,
    ];
}

function fetchDashboard(mysqli $conn, int $userId, int $specialistProfileId): array {
    $appointments = [];
    $appointmentSql = "
        SELECT
            a.id,
            a.client_id,
            a.specialist_id,
            a.service_id,
            a.appointment_date,
            a.appointment_time,
            COALESCE(a.status, 'pending') AS status,
            a.created_at,
            COALESCE(u.name, 'Клиент') AS client_name,
            COALESCE(u.email, '') AS client_email,
            COALESCE(u.avatar, '') AS client_avatar,
            COALESCE(serv.name, 'Индивидуальная консультация') AS service_name,
            COALESCE(serv.price, 0) AS price
        FROM appointments a
        LEFT JOIN users u ON a.client_id = u.id
        LEFT JOIN services serv ON a.service_id = serv.id
        WHERE a.specialist_id = ? OR a.specialist_id = ?
        ORDER BY
            CASE
                WHEN CONCAT(a.appointment_date, ' ', a.appointment_time) >= NOW()
                     AND COALESCE(a.status, 'pending') IN ('pending', 'confirmed') THEN 0
                ELSE 1
            END,
            a.appointment_date ASC,
            a.appointment_time ASC
        LIMIT 40
    ";

    $stmt = $conn->prepare($appointmentSql);
    if ($stmt) {
        $stmt->bind_param('ii', $userId, $specialistProfileId);
        $stmt->execute();
        $result = $stmt->get_result();
        while ($row = $result->fetch_assoc()) {
            $row['client_avatar'] = normalizeAvatar($row['client_avatar'] ?? '');
            $appointments[] = $row;
        }
        $stmt->close();
    }

    $clients = [];
    $clientSql = "
        SELECT
            u.id,
            COALESCE(u.name, 'Клиент') AS name,
            COALESCE(u.email, '') AS email,
            COALESCE(u.avatar, '') AS avatar,
            COUNT(a.id) AS appointments_count,
            MAX(CONCAT(a.appointment_date, ' ', a.appointment_time)) AS last_appointment
        FROM appointments a
        LEFT JOIN users u ON a.client_id = u.id
        WHERE a.specialist_id = ? OR a.specialist_id = ?
        GROUP BY u.id, u.name, u.email, u.avatar
        ORDER BY last_appointment DESC
        LIMIT 24
    ";

    $clientStmt = $conn->prepare($clientSql);
    if ($clientStmt) {
        $clientStmt->bind_param('ii', $userId, $specialistProfileId);
        $clientStmt->execute();
        $clientResult = $clientStmt->get_result();
        while ($row = $clientResult->fetch_assoc()) {
            $row['avatar'] = normalizeAvatar($row['avatar'] ?? '');
            $clients[] = $row;
        }
        $clientStmt->close();
    }

    $notes = [];
    $notesStmt = $conn->prepare("SELECT id, note_type, content, created_at FROM specialist_notes WHERE specialist_user_id = ? ORDER BY created_at DESC LIMIT 30");
    if ($notesStmt) {
        $notesStmt->bind_param('i', $userId);
        $notesStmt->execute();
        $notesResult = $notesStmt->get_result();
        while ($row = $notesResult->fetch_assoc()) {
            $notes[] = $row;
        }
        $notesStmt->close();
    }

    $totalClients = count($clients);
    $activeClients = 0;
    $upcomingAppointments = 0;
    $completedAppointments = 0;
    $weekLoad = 0;
    $today = new DateTimeImmutable('today');
    $weekStart = $today->modify('-6 days');
    $weekEnd = $today->modify('+6 days');

    foreach ($appointments as $appointment) {
        $status = $appointment['status'] ?? 'pending';
        $dateTime = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', ($appointment['appointment_date'] ?? '') . ' ' . substr((string)($appointment['appointment_time'] ?? '00:00:00'), 0, 8));
        if (!$dateTime) {
            $dateTime = DateTimeImmutable::createFromFormat('Y-m-d H:i', ($appointment['appointment_date'] ?? '') . ' ' . substr((string)($appointment['appointment_time'] ?? '00:00'), 0, 5));
        }

        if (in_array($status, ['pending', 'confirmed'], true)) {
            $activeClients += 1;
            if ($dateTime && $dateTime >= new DateTimeImmutable()) $upcomingAppointments += 1;
        }

        if ($status === 'completed') $completedAppointments += 1;
        if ($dateTime && $dateTime >= $weekStart && $dateTime <= $weekEnd) $weekLoad += 1;
    }

    $activeClientIds = [];
    foreach ($appointments as $appointment) {
        if (in_array(($appointment['status'] ?? 'pending'), ['pending', 'confirmed'], true)) {
            $activeClientIds[(int)($appointment['client_id'] ?? 0)] = true;
        }
    }
    $activeClients = count(array_filter(array_keys($activeClientIds)));

    $averageRating = 0;
    if (tableExists($conn, 'reviews') && columnExists($conn, 'reviews', 'rating')) {
        $ratingSql = "SELECT AVG(rating) AS avg_rating FROM reviews WHERE (specialist_id = ? OR specialist_id = ?)";
        if (columnExists($conn, 'reviews', 'status')) {
            $ratingSql .= " AND status = 'approved'";
        }
        $ratingStmt = $conn->prepare($ratingSql);
        if ($ratingStmt) {
            $ratingStmt->bind_param('ii', $userId, $specialistProfileId);
            $ratingStmt->execute();
            $ratingRow = $ratingStmt->get_result()->fetch_assoc();
            $averageRating = round((float)($ratingRow['avg_rating'] ?? 0), 1);
            $ratingStmt->close();
        }
    }

    return [
        'stats' => [
            'totalClients' => $totalClients,
            'activeClients' => $activeClients,
            'upcomingAppointments' => $upcomingAppointments,
            'completedAppointments' => $completedAppointments,
            'notesCount' => count($notes),
            'weekLoad' => $weekLoad,
            'averageRating' => $averageRating,
        ],
        'appointments' => $appointments,
        'clients' => $clients,
        'notes' => $notes,
        'week' => [],
    ];
}

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $action = $_GET['action'] ?? 'dashboard';
    $body = $method === 'POST' ? readJson() : [];
    $requestedUserId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : (isset($body['user_id']) ? (int)$body['user_id'] : null);
    $userId = luchik_assert_same_user($requestedUserId);
    $context = getSpecialistContext($conn, $userId);

    if ($method === 'POST' && $action === 'add-note') {
        $noteType = trim((string)($body['note_type'] ?? 'observe'));
        $content = trim((string)($body['content'] ?? ''));
        $allowedTypes = ['observe', 'plan', 'follow_up'];

        if (!in_array($noteType, $allowedTypes, true)) $noteType = 'observe';
        if ($content === '') respond(['success' => false, 'message' => 'Добавьте текст заметки'], 422);
        if (mb_strlen($content) > 900) respond(['success' => false, 'message' => 'Сделайте заметку чуть короче'], 422);

        $stmt = $conn->prepare("INSERT INTO specialist_notes (specialist_user_id, note_type, content) VALUES (?, ?, ?)");
        if (!$stmt) respond(['success' => false, 'message' => 'Не получилось сохранить заметку'], 500);
        $stmt->bind_param('iss', $context['user_id'], $noteType, $content);
        $ok = $stmt->execute();
        $stmt->close();

        if (!$ok) respond(['success' => false, 'message' => 'Не получилось сохранить заметку'], 500);
        respond(['success' => true, 'message' => 'Заметка сохранена']);
    }

    if ($method === 'POST' && $action === 'delete-note') {
        $noteId = (int)($body['note_id'] ?? 0);
        if ($noteId <= 0) respond(['success' => false, 'message' => 'Заметка не найдена'], 404);

        $stmt = $conn->prepare("DELETE FROM specialist_notes WHERE id = ? AND specialist_user_id = ?");
        if (!$stmt) respond(['success' => false, 'message' => 'Не получилось удалить заметку'], 500);
        $stmt->bind_param('ii', $noteId, $context['user_id']);
        $ok = $stmt->execute();
        $stmt->close();

        if (!$ok) respond(['success' => false, 'message' => 'Не получилось удалить заметку'], 500);
        respond(['success' => true, 'message' => 'Заметка удалена']);
    }

    $dashboard = fetchDashboard($conn, $context['user_id'], $context['specialist_profile_id']);
    respond(['success' => true, 'dashboard' => $dashboard]);
} catch (Throwable $error) {
    respond(['success' => false, 'message' => 'Не получилось открыть рабочий кабинет. Попробуйте позже.'], 500);
} finally {
    if (isset($conn) && $conn instanceof mysqli) {
        $conn->close();
    }
}
