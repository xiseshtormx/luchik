<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=30, stale-while-revalidate=60');

require_once __DIR__ . '/cors.php';

require_once 'database.php';

function columnExists(mysqli $conn, string $table, string $column): bool
{
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $result = $conn->query("SHOW COLUMNS FROM `$table` LIKE '$column'");
    return $result && $result->num_rows > 0;
}

function tableExists(mysqli $conn, string $table): bool
{
    $table = $conn->real_escape_string($table);
    $result = $conn->query("SHOW TABLES LIKE '$table'");
    return $result && $result->num_rows > 0;
}

function normalizeAvatar(?string $avatar): string
{
    $avatar = trim((string)$avatar);
    return $avatar === '' ? '/images/default-avatar.jpg' : $avatar;
}

function splitTags(string $value): array
{
    $items = array_map('trim', explode(',', $value));
    $items = array_values(array_filter($items, fn($item) => $item !== ''));
    return count($items) > 0 ? $items : ['консультация'];
}

try {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Не передан ID специалиста'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (!tableExists($conn, 'specialists')) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Таблица специалистов не найдена'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $hasUserOnline = columnExists($conn, 'users', 'is_online');
    $hasLastSeen = columnExists($conn, 'users', 'last_seen');
    $hasSpecialistActive = columnExists($conn, 'specialists', 'is_active');

    $onlineSelect = '0 as online';
    if ($hasUserOnline && $hasLastSeen) {
        $onlineSelect = "CASE WHEN COALESCE(u.is_online, 0) = 1 OR u.last_seen >= (NOW() - INTERVAL 10 MINUTE) THEN 1 ELSE 0 END as online";
    } elseif ($hasUserOnline) {
        $onlineSelect = "CASE WHEN COALESCE(u.is_online, 0) = 1 THEN 1 ELSE 0 END as online";
    } elseif ($hasLastSeen) {
        $onlineSelect = "CASE WHEN u.last_seen >= (NOW() - INTERVAL 10 MINUTE) THEN 1 ELSE 0 END as online";
    }

    $activeSelect = $hasSpecialistActive ? 'COALESCE(s.is_active, 1) as is_active' : '1 as is_active';

    $stmt = $conn->prepare("
        SELECT
            s.id as specialist_id,
            u.id as user_id,
            u.name,
            u.avatar,
            COALESCE(s.specialization, '') as specialization,
            COALESCE(s.description, '') as description,
            COALESCE(s.education, '') as education,
            COALESCE(s.experience, 0) as experience,
            COALESCE(s.price_per_hour, 0) as price_per_hour,
            COALESCE(s.rating, 0) as rating,
            COALESCE(s.reviews_count, 0) as reviews_count,
            COALESCE(s.created_at, u.created_at) as created_at,
            $activeSelect,
            $onlineSelect
        FROM specialists s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.id = ? AND u.role = 'specialist'
        LIMIT 1
    ");

    if (!$stmt) {
        throw new Exception('prepare_failed');
    }

    $stmt->bind_param('i', $id);
    $stmt->execute();
    $result = $stmt->get_result();
    $row = $result->fetch_assoc();
    $stmt->close();

    if (!$row) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Специалист не найден'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $specialistId = (int)$row['specialist_id'];
    $specialization = trim($row['specialization'] ?? '');
    $description = trim($row['description'] ?? '');
    $education = trim($row['education'] ?? '');

    $completedAppointments = 0;
    if (tableExists($conn, 'appointments')) {
        $countStmt = $conn->prepare("SELECT COUNT(*) as total FROM appointments WHERE specialist_id = ? AND status IN ('confirmed', 'completed')");
        if ($countStmt) {
            $countStmt->bind_param('i', $specialistId);
            $countStmt->execute();
            $countResult = $countStmt->get_result();
            $countRow = $countResult->fetch_assoc();
            $completedAppointments = (int)($countRow['total'] ?? 0);
            $countStmt->close();
        }
    }

    $reviews = [];
    if (tableExists($conn, 'reviews')) {
        $reviewStmt = $conn->prepare("
            SELECT
                r.id,
                r.rating,
                COALESCE(r.text, '') as text,
                r.created_at,
                CASE WHEN COALESCE(r.is_anonymous, 0) = 1 THEN 'Пользователь сервиса' ELSE COALESCE(u.name, 'Пользователь сервиса') END as author
            FROM reviews r
            LEFT JOIN users u ON u.id = r.user_id
            WHERE r.specialist_id = ?
              AND r.status = 'approved'
              AND COALESCE(r.is_public, 0) = 1
            ORDER BY r.created_at DESC
            LIMIT 6
        ");

        if ($reviewStmt) {
            $reviewStmt->bind_param('i', $specialistId);
            $reviewStmt->execute();
            $reviewResult = $reviewStmt->get_result();

            while ($review = $reviewResult->fetch_assoc()) {
                $reviews[] = [
                    'id' => (int)$review['id'],
                    'rating' => (float)$review['rating'],
                    'text' => $review['text'],
                    'author' => $review['author'],
                    'created_at' => $review['created_at'],
                ];
            }

            $reviewStmt->close();
        }
    }

    $specialist = [
        'id' => $specialistId,
        'user_id' => (int)$row['user_id'],
        'name' => $row['name'] ?: 'Специалист Лучика',
        'photo' => normalizeAvatar($row['avatar'] ?? ''),
        'rating' => (float)$row['rating'],
        'reviews' => (int)$row['reviews_count'],
        'price' => (int)$row['price_per_hour'],
        'experience' => (int)$row['experience'],
        'specialization' => $specialization !== '' ? $specialization : 'Индивидуальные консультации',
        'description' => $description !== '' ? $description : 'Помогает бережно разобраться в запросе и подобрать комфортный темп работы.',
        'education' => $education !== '' ? $education : 'Информация об образовании уточняется.',
        'tags' => splitTags($specialization),
        'online' => (bool)$row['online'],
        'is_active' => (int)$row['is_active'],
        'completedAppointments' => $completedAppointments,
        'publicReviews' => $reviews,
        'created_at' => $row['created_at'] ?? null,
    ];

    echo json_encode(['success' => true, 'specialist' => $specialist], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Не удалось загрузить профиль специалиста. Попробуйте позже.'
    ], JSON_UNESCAPED_UNICODE);
} finally {
    if (isset($conn) && $conn instanceof mysqli) {
        $conn->close();
    }
}
?>
