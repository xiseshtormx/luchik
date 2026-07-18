<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

mysqli_report(MYSQLI_REPORT_OFF);
require_once 'database.php';

function jsonResponse(array $payload, int $code = 200): void {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array {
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

function getAdminUser(mysqli $conn): array {
    $userId = luchik_require_role('admin');

    $stmt = $conn->prepare("SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1");
    if (!$stmt) {
        jsonResponse(['success' => false, 'message' => 'Не удалось проверить доступ'], 500);
    }

    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result->fetch_assoc();
    $stmt->close();

    if (!$user || ($user['role'] ?? '') !== 'admin') {
        jsonResponse(['success' => false, 'message' => 'Недостаточно прав для этого раздела'], 403);
    }

    return $user;
}

function scalar(mysqli $conn, string $sql, $fallback = 0) {
    $result = $conn->query($sql);
    if (!$result) return $fallback;

    $row = $result->fetch_assoc();
    if (!$row) return $fallback;

    return array_values($row)[0] ?? $fallback;
}

function fetchRows(mysqli $conn, string $sql): array {
    $result = $conn->query($sql);
    if (!$result) {
        error_log('Admin SQL error: ' . $conn->error . ' | SQL: ' . $sql);
        return [];
    }

    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = $row;
    }
    return $rows;
}

function safeDateOrder(string $table): string {
    return columnExists($GLOBALS['conn'], $table, 'created_at') ? 'created_at DESC' : 'id DESC';
}

function moodMeta(string $mood): array {
    $map = [
        'great' => 'Светлое',
        'good' => 'Спокойное',
        'normal' => 'Ровное',
        'sad' => 'Грустное',
        'anxious' => 'Тревожное',
        'tired' => 'Усталость'
    ];

    return ['id' => $mood, 'label' => $map[$mood] ?? $mood];
}

function recalculateSpecialistRating(mysqli $conn, int $specialistId): void {
    if ($specialistId <= 0 || !tableExists($conn, 'reviews') || !tableExists($conn, 'specialists')) return;
    if (!columnExists($conn, 'specialists', 'rating') || !columnExists($conn, 'specialists', 'reviews_count')) return;

    $stmt = $conn->prepare("SELECT AVG(rating) as avg_rating, COUNT(*) as total FROM reviews WHERE specialist_id = ? AND status = 'approved' AND is_public = 1");
    if (!$stmt) return;

    $stmt->bind_param('i', $specialistId);
    $stmt->execute();
    $result = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    $rating = $result && $result['avg_rating'] !== null ? round((float)$result['avg_rating'], 1) : 0;
    $total = $result ? (int)$result['total'] : 0;

    $update = $conn->prepare("UPDATE specialists SET rating = ?, reviews_count = ? WHERE id = ?");
    if (!$update) return;

    $update->bind_param('dii', $rating, $total, $specialistId);
    $update->execute();
    $update->close();
}

$adminUser = getAdminUser($conn);
$action = $_GET['action'] ?? $_POST['action'] ?? '';

try {
    if ($action === 'get_stats') {
        $stats = [];
        $stats['users'] = tableExists($conn, 'users') ? (int)scalar($conn, "SELECT COUNT(*) FROM users WHERE role = 'client'") : 0;
        $stats['allUsers'] = tableExists($conn, 'users') ? (int)scalar($conn, "SELECT COUNT(*) FROM users") : 0;
        $stats['blockedUsers'] = tableExists($conn, 'users') && columnExists($conn, 'users', 'is_blocked') ? (int)scalar($conn, "SELECT COUNT(*) FROM users WHERE is_blocked = 1") : 0;
        $stats['activeNotes'] = tableExists($conn, 'notes') ? (int)scalar($conn, "SELECT COUNT(DISTINCT user_id) FROM notes") : 0;
        $stats['totalNotes'] = tableExists($conn, 'notes') ? (int)scalar($conn, "SELECT COUNT(*) FROM notes") : 0;
        $stats['appointments'] = tableExists($conn, 'appointments') ? (int)scalar($conn, "SELECT COUNT(*) FROM appointments WHERE appointment_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)") : 0;
        $stats['upcomingAppointments'] = tableExists($conn, 'appointments') ? (int)scalar($conn, "SELECT COUNT(*) FROM appointments WHERE appointment_date >= CURDATE() AND status IN ('pending', 'confirmed')") : 0;
        $stats['pendingAppointments'] = tableExists($conn, 'appointments') && columnExists($conn, 'appointments', 'status') ? (int)scalar($conn, "SELECT COUNT(*) FROM appointments WHERE status = 'pending'") : 0;
        $stats['specialists'] = tableExists($conn, 'specialists') ? (int)scalar($conn, "SELECT COUNT(*) FROM specialists") : 0;
        $stats['activeSpecialists'] = tableExists($conn, 'specialists') && columnExists($conn, 'specialists', 'is_active') ? (int)scalar($conn, "SELECT COUNT(*) FROM specialists WHERE is_active = 1") : 0;
        $stats['pendingSpecialists'] = tableExists($conn, 'specialists') && columnExists($conn, 'specialists', 'is_active') ? (int)scalar($conn, "SELECT COUNT(*) FROM specialists WHERE is_active = 0") : 0;
        $stats['pendingReviews'] = tableExists($conn, 'reviews') ? (int)scalar($conn, "SELECT COUNT(*) FROM reviews WHERE status = 'pending'") : 0;
        $stats['approvedReviews'] = tableExists($conn, 'reviews') ? (int)scalar($conn, "SELECT COUNT(*) FROM reviews WHERE status = 'approved' AND is_public = 1") : 0;
        $stats['openReports'] = tableExists($conn, 'reports') ? (int)scalar($conn, "SELECT COUNT(*) FROM reports WHERE status IN ('new', 'in_progress')") : 0;

        $topMood = tableExists($conn, 'notes') ? fetchRows($conn, "SELECT mood, COUNT(*) as total FROM notes GROUP BY mood ORDER BY total DESC LIMIT 1") : [];
        $stats['topMood'] = !empty($topMood) ? moodMeta($topMood[0]['mood'])['label'] : 'Нет данных';

        $attention = $stats['pendingReviews'] + $stats['pendingSpecialists'] + $stats['openReports'];
        $stats['platformHealth'] = $attention > 5 ? 'Есть задачи на сегодня' : ($attention > 0 ? 'Работает стабильно' : 'Всё спокойно');

        jsonResponse(['success' => true, 'stats' => $stats]);
    }

    if ($action === 'get_users') {
        $createdOrder = columnExists($conn, 'users', 'created_at') ? 'u.created_at DESC' : 'u.id DESC';
        $hasBlocked = columnExists($conn, 'users', 'is_blocked');
        $blockedSelect = $hasBlocked ? 'u.is_blocked' : '0 as is_blocked';
        $phoneSelect = columnExists($conn, 'users', 'phone') ? 'u.phone' : "'' as phone";
        $createdSelect = columnExists($conn, 'users', 'created_at') ? 'u.created_at' : 'NULL as created_at';
        $avatarSelect = columnExists($conn, 'users', 'avatar') ? 'u.avatar' : "'' as avatar";

        $users = fetchRows($conn, "
            SELECT
                u.id, u.name, u.email, {$phoneSelect}, u.role, {$avatarSelect}, {$createdSelect}, {$blockedSelect},
                COUNT(DISTINCT n.id) as notes_count,
                COUNT(DISTINCT a.id) as appointments_count
            FROM users u
            LEFT JOIN notes n ON n.user_id = u.id
            LEFT JOIN appointments a ON a.client_id = u.id
            GROUP BY u.id
            ORDER BY {$createdOrder}
            LIMIT 120
        ");

        jsonResponse(['success' => true, 'users' => $users]);
    }

    if ($action === 'update_user_status') {
        $data = readJsonBody();
        $userId = (int)($data['user_id'] ?? 0);
        $isBlocked = !empty($data['is_blocked']) ? 1 : 0;

        if ($userId <= 0) jsonResponse(['success' => false, 'message' => 'Профиль не найден'], 400);

        $stmt = $conn->prepare("UPDATE users SET is_blocked = ? WHERE id = ? AND role != 'admin'");
        $stmt->bind_param('ii', $isBlocked, $userId);
        $stmt->execute();
        $stmt->close();

        jsonResponse(['success' => true]);
    }

    if ($action === 'get_specialists') {
        if (!tableExists($conn, 'specialists')) jsonResponse(['success' => true, 'specialists' => []]);

        $createdOrder = columnExists($conn, 'specialists', 'created_at') ? 's.created_at DESC' : 's.id DESC';
        $specialists = fetchRows($conn, "
            SELECT
                s.id as specialist_id,
                s.user_id,
                u.name,
                u.email,
                COALESCE(u.avatar, '') as avatar,
                COALESCE(s.specialization, '') as specialization,
                COALESCE(s.description, '') as description,
                COALESCE(s.experience, 0) as experience,
                COALESCE(s.price_per_hour, 0) as price_per_hour,
                COALESCE(s.rating, 0) as rating,
                COALESCE(s.reviews_count, 0) as reviews_count,
                COALESCE(s.is_active, 0) as is_active,
                COUNT(DISTINCT a.id) as appointments_count
            FROM specialists s
            JOIN users u ON u.id = s.user_id
            LEFT JOIN appointments a ON (a.specialist_id = s.id OR a.specialist_id = s.user_id)
            GROUP BY s.id
            ORDER BY {$createdOrder}
        ");

        jsonResponse(['success' => true, 'specialists' => $specialists]);
    }

    if ($action === 'update_specialist_status') {
        $data = readJsonBody();
        $specialistId = (int)($data['specialist_id'] ?? 0);
        $isActive = !empty($data['is_active']) ? 1 : 0;

        if ($specialistId <= 0) jsonResponse(['success' => false, 'message' => 'Специалист не найден'], 400);

        $stmt = $conn->prepare("UPDATE specialists SET is_active = ? WHERE id = ? OR user_id = ?");
        $stmt->bind_param('iii', $isActive, $specialistId, $specialistId);
        $stmt->execute();
        $stmt->close();

        jsonResponse(['success' => true]);
    }

    if ($action === 'get_appointments') {
        if (!tableExists($conn, 'appointments')) jsonResponse(['success' => true, 'appointments' => []]);

        $appointments = fetchRows($conn, "
            SELECT
                a.id,
                a.client_id,
                a.specialist_id,
                a.service_id,
                a.appointment_date,
                a.appointment_time,
                COALESCE(a.status, 'pending') as status,
                COALESCE(a.notes, '') as notes,
                a.created_at,
                TIMESTAMP(a.appointment_date, a.appointment_time) as appointment_at,
                client.name as client_name,
                COALESCE(client.avatar, '') as client_avatar,
                COALESCE(s_by_id.id, s_by_user.id) as resolved_specialist_id,
                COALESCE(s_by_id.user_id, s_by_user.user_id, a.specialist_id) as specialist_user_id,
                specialist_user.name as specialist_name,
                COALESCE(specialist_user.avatar, '') as specialist_avatar,
                COALESCE(s_by_id.specialization, s_by_user.specialization, '') as specialization,
                COALESCE(serv.name, 'Консультация') as service_name,
                COALESCE(serv.price, s_by_id.price_per_hour, s_by_user.price_per_hour, 0) as price,
                CASE
                    WHEN COALESCE(a.status, 'pending') IN ('pending', 'confirmed') AND TIMESTAMP(a.appointment_date, a.appointment_time) >= NOW() THEN 0
                    WHEN COALESCE(a.status, 'pending') = 'pending' THEN 1
                    WHEN COALESCE(a.status, 'pending') = 'confirmed' THEN 2
                    WHEN COALESCE(a.status, 'pending') = 'completed' THEN 3
                    ELSE 4
                END as sort_group
            FROM appointments a
            LEFT JOIN users client ON client.id = a.client_id
            LEFT JOIN specialists s_by_id ON s_by_id.id = a.specialist_id
            LEFT JOIN specialists s_by_user ON s_by_id.id IS NULL AND s_by_user.user_id = a.specialist_id
            LEFT JOIN users specialist_user ON specialist_user.id = COALESCE(s_by_id.user_id, s_by_user.user_id, a.specialist_id)
            LEFT JOIN services serv ON serv.id = a.service_id
            ORDER BY
                sort_group ASC,
                CASE WHEN sort_group = 0 THEN a.appointment_date END ASC,
                CASE WHEN sort_group = 0 THEN a.appointment_time END ASC,
                a.appointment_date DESC,
                a.appointment_time DESC,
                a.id DESC
            LIMIT 160
        ");

        $uniqueAppointments = [];
        foreach ($appointments as $appointment) {
            $uniqueAppointments[(int)$appointment['id']] = $appointment;
        }

        jsonResponse(['success' => true, 'appointments' => array_values($uniqueAppointments)]);
    }

    if ($action === 'update_appointment_status') {
        $data = readJsonBody();
        $appointmentId = (int)($data['appointment_id'] ?? 0);
        $status = (string)($data['status'] ?? 'pending');
        $allowed = ['pending', 'confirmed', 'completed', 'cancelled'];

        if ($appointmentId <= 0 || !in_array($status, $allowed, true)) {
            jsonResponse(['success' => false, 'message' => 'Не удалось обновить консультацию'], 400);
        }

        $stmt = $conn->prepare("UPDATE appointments SET status = ? WHERE id = ?");
        $stmt->bind_param('si', $status, $appointmentId);
        $stmt->execute();
        $stmt->close();

        jsonResponse(['success' => true]);
    }

    if ($action === 'get_reviews') {
        if (!tableExists($conn, 'reviews')) jsonResponse(['success' => true, 'reviews' => []]);

        $reviews = fetchRows($conn, "
            SELECT
                r.id,
                r.user_id,
                r.specialist_id,
                r.rating,
                r.text,
                r.status,
                r.is_public,
                r.is_verified,
                r.is_anonymous,
                r.created_at,
                user.name as user_name,
                specialist_user.name as specialist_name
            FROM reviews r
            LEFT JOIN users user ON user.id = r.user_id
            LEFT JOIN specialists s ON s.id = r.specialist_id
            LEFT JOIN users specialist_user ON specialist_user.id = s.user_id
            ORDER BY r.created_at DESC
            LIMIT 120
        ");

        jsonResponse(['success' => true, 'reviews' => $reviews]);
    }

    if ($action === 'update_review_status') {
        $data = readJsonBody();
        $reviewId = (int)($data['review_id'] ?? 0);
        $status = (string)($data['status'] ?? 'pending');
        $allowed = ['pending', 'approved', 'rejected'];

        if ($reviewId <= 0 || !in_array($status, $allowed, true)) {
            jsonResponse(['success' => false, 'message' => 'Не удалось обновить отзыв'], 400);
        }

        $isPublic = $status === 'approved' ? 1 : 0;
        $stmt = $conn->prepare("UPDATE reviews SET status = ?, is_public = ? WHERE id = ?");
        $stmt->bind_param('sii', $status, $isPublic, $reviewId);
        $stmt->execute();
        $stmt->close();

        $specialistId = (int)scalar($conn, "SELECT specialist_id FROM reviews WHERE id = {$reviewId}", 0);
        recalculateSpecialistRating($conn, $specialistId);

        jsonResponse(['success' => true]);
    }

    if ($action === 'get_reports') {
        $reports = fetchRows($conn, "
            SELECT r.id, r.user_id, r.type, r.message, r.status, r.created_at, u.name as user_name
            FROM reports r
            LEFT JOIN users u ON u.id = r.user_id
            ORDER BY r.created_at DESC
            LIMIT 120
        ");

        jsonResponse(['success' => true, 'reports' => $reports]);
    }

    if ($action === 'update_report_status') {
        $data = readJsonBody();
        $reportId = (int)($data['report_id'] ?? 0);
        $status = (string)($data['status'] ?? 'in_progress');
        $allowed = ['new', 'in_progress', 'resolved'];

        if ($reportId <= 0 || !in_array($status, $allowed, true)) {
            jsonResponse(['success' => false, 'message' => 'Не удалось обновить обращение'], 400);
        }

        $stmt = $conn->prepare("UPDATE reports SET status = ? WHERE id = ?");
        $stmt->bind_param('si', $status, $reportId);
        $stmt->execute();
        $stmt->close();

        jsonResponse(['success' => true]);
    }

    if ($action === 'get_mood_analytics') {
        if (!tableExists($conn, 'notes')) jsonResponse(['success' => true, 'analytics' => []]);

        $total = (int)scalar($conn, "SELECT COUNT(*) FROM notes", 0);
        $rows = fetchRows($conn, "SELECT mood, COUNT(*) as count FROM notes GROUP BY mood ORDER BY count DESC");
        $analytics = [];

        foreach ($rows as $row) {
            $mood = moodMeta((string)$row['mood']);
            $count = (int)$row['count'];
            $analytics[] = [
                'id' => $mood['id'],
                'label' => $mood['label'],
                'count' => $count,
                'percent' => $total > 0 ? round($count / $total * 100) : 0
            ];
        }

        jsonResponse(['success' => true, 'analytics' => $analytics]);
    }

    if ($action === 'get_activity') {
        $activity = [];

        if (tableExists($conn, 'users')) {
            $createdSelect = columnExists($conn, 'users', 'created_at') ? 'created_at' : 'NULL as created_at';
            $rows = fetchRows($conn, "SELECT id, name, role, {$createdSelect} FROM users ORDER BY id DESC LIMIT 5");
            foreach ($rows as $row) {
                $activity[] = [
                    'id' => $row['id'],
                    'type' => 'user',
                    'title' => 'Новый профиль',
                    'description' => ($row['name'] ?? 'Пользователь') . ' присоединился к сервису',
                    'created_at' => $row['created_at'] ?? null
                ];
            }
        }

        if (tableExists($conn, 'reviews')) {
            $rows = fetchRows($conn, "SELECT id, status, created_at FROM reviews ORDER BY created_at DESC LIMIT 5");
            foreach ($rows as $row) {
                $activity[] = [
                    'id' => $row['id'],
                    'type' => 'review',
                    'title' => 'Отзыв',
                    'description' => 'Появился отзыв со статусом: ' . ($row['status'] ?? 'pending'),
                    'created_at' => $row['created_at'] ?? null
                ];
            }
        }

        if (tableExists($conn, 'appointments')) {
            $rows = fetchRows($conn, "SELECT id, status, appointment_date as created_at FROM appointments ORDER BY id DESC LIMIT 5");
            foreach ($rows as $row) {
                $activity[] = [
                    'id' => $row['id'],
                    'type' => 'appointment',
                    'title' => 'Консультация',
                    'description' => 'Запись получила статус: ' . ($row['status'] ?? 'pending'),
                    'created_at' => $row['created_at'] ?? null
                ];
            }
        }

        usort($activity, function ($a, $b) {
            return strtotime($b['created_at'] ?? '1970-01-01') <=> strtotime($a['created_at'] ?? '1970-01-01');
        });

        jsonResponse(['success' => true, 'activity' => array_slice($activity, 0, 10)]);
    }

    jsonResponse(['success' => false, 'message' => 'Действие не найдено'], 404);
} catch (Throwable $error) {
    error_log('[admin-api] ' . $error->getMessage());
    jsonResponse(['success' => false, 'message' => 'Не удалось выполнить действие. Попробуйте обновить страницу.'], 500);
}
?>
