<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=20, stale-while-revalidate=40');
require_once __DIR__ . '/cors.php';

require_once 'database.php';

function columnExists(mysqli $conn, string $table, string $column): bool
{
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $result = $conn->query("SHOW COLUMNS FROM `$table` LIKE '$column'");
    return $result && $result->num_rows > 0;
}

function specialistsTableExists(mysqli $conn): bool
{
    $result = $conn->query("SHOW TABLES LIKE 'specialists'");
    return $result && $result->num_rows > 0;
}

function normalizeAvatar(?string $avatar): string
{
    $avatar = trim((string)$avatar);

    if ($avatar === '') {
        return '/images/default-avatar.jpg';
    }

    return $avatar;
}

try {
    if (!specialistsTableExists($conn)) {
        echo json_encode(['success' => true, 'specialists' => []], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $hasUserOnline = columnExists($conn, 'users', 'is_online');
    $hasLastSeen = columnExists($conn, 'users', 'last_seen');
    $hasSpecialistActive = columnExists($conn, 'specialists', 'is_active');
    $hasUserBlocked = columnExists($conn, 'users', 'is_blocked');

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
            $activeSelect,
            $onlineSelect
        FROM users u
        INNER JOIN specialists s ON u.id = s.user_id
        WHERE u.role = 'specialist'
          " . ($hasSpecialistActive ? "AND COALESCE(s.is_active, 1) = 1" : "") . "
          " . ($hasUserBlocked ? "AND COALESCE(u.is_blocked, 0) = 0" : "") . "
        ORDER BY online DESC, rating DESC, reviews_count DESC, u.name ASC
    ");

    if (!$stmt) {
        throw new Exception('prepare_failed');
    }

    $stmt->execute();
    $result = $stmt->get_result();

    $specialists = [];

    while ($row = $result->fetch_assoc()) {
        $specialization = trim($row['specialization'] ?? '');
        $description = trim($row['description'] ?? '');
        $education = trim($row['education'] ?? '');
        $specialistId = (int)$row['specialist_id'];

        $specialists[] = [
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
            'tags' => array_values(array_filter(array_map('trim', explode(',', $specialization)))) ?: ['консультация'],
            'online' => (bool)$row['online'],
            'is_active' => (int)$row['is_active'],
            'microOffer' => $description !== '' ? $description : 'Бережный старт и спокойная онлайн-запись.'
        ];
    }

    $stmt->close();

    echo json_encode(['success' => true, 'specialists' => $specialists], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Не удалось загрузить специалистов. Попробуйте позже.'
    ], JSON_UNESCAPED_UNICODE);
} finally {
    if (isset($conn) && $conn instanceof mysqli) {
        $conn->close();
    }
}
?>
