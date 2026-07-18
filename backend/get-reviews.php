<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

require_once 'database.php';

function jsonResponse(array $payload, int $code = 200): void {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function tableExists(mysqli $conn, string $table): bool {
    $tableEscaped = $conn->real_escape_string($table);
    $result = $conn->query("SHOW TABLES LIKE '{$tableEscaped}'");
    return $result && $result->num_rows > 0;
}

function columnExists(mysqli $conn, string $table, string $column): bool {
    $tableEscaped = $conn->real_escape_string($table);
    $columnEscaped = $conn->real_escape_string($column);
    $result = $conn->query("SHOW COLUMNS FROM `{$tableEscaped}` LIKE '{$columnEscaped}'");
    return $result && $result->num_rows > 0;
}

function maskReviewerName($name, $isAnonymous): string {
    if ((int)$isAnonymous === 1 || trim((string)$name) === '') {
        return 'Анонимный пользователь';
    }

    $parts = preg_split('/\s+/u', trim((string)$name));
    $firstName = $parts[0] ?? 'Пользователь';
    $lastName = $parts[1] ?? '';

    if ($lastName === '') {
        return $firstName;
    }

    $letter = function_exists('mb_substr') ? mb_substr($lastName, 0, 1, 'UTF-8') : substr($lastName, 0, 1);
    return $firstName . ' ' . $letter . '.';
}

function assertReviewsSchema(mysqli $conn): void {
    if (!tableExists($conn, 'reviews')) {
        throw new Exception('Сервис отзывов временно недоступен');
    }

    $requiredColumns = ['user_id', 'specialist_id', 'rating', 'text', 'status', 'is_public', 'is_verified', 'is_anonymous', 'created_at'];
    $missingColumns = [];

    foreach ($requiredColumns as $column) {
        if (!columnExists($conn, 'reviews', $column)) {
            $missingColumns[] = $column;
        }
    }

    if (!empty($missingColumns)) {
        throw new Exception('Сервис отзывов временно недоступен');
    }
}

try {
    assertReviewsSchema($conn);

    $sql = "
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
            u.name AS user_name,
            su.name AS specialist_name
        FROM reviews r
        JOIN users u ON r.user_id = u.id
        LEFT JOIN specialists sp ON r.specialist_id = sp.id
        LEFT JOIN users su ON sp.user_id = su.id
        WHERE r.status = 'approved' AND r.is_public = 1
        ORDER BY r.created_at DESC, r.id DESC
    ";

    $result = $conn->query($sql);
    if (!$result) {
        throw new Exception('Не удалось получить отзывы');
    }

    $reviews = [];
    $ratingSum = 0;
    $verifiedCount = 0;
    $specialistIds = [];

    while ($row = $result->fetch_assoc()) {
        $rating = (int)$row['rating'];
        $ratingSum += $rating;

        if ((int)$row['is_verified'] === 1) {
            $verifiedCount++;
        }

        if (!empty($row['specialist_id'])) {
            $specialistIds[(int)$row['specialist_id']] = true;
        }

        $reviews[] = [
            'id' => (int)$row['id'],
            'user_id' => (int)$row['user_id'],
            'user_name' => maskReviewerName($row['user_name'], $row['is_anonymous']),
            'specialist_id' => $row['specialist_id'] ? (int)$row['specialist_id'] : null,
            'specialist_name' => $row['specialist_name'] ?: 'Специалист Лучика',
            'rating' => $rating,
            'text' => $row['text'],
            'is_verified' => (int)$row['is_verified'],
            'is_anonymous' => (int)$row['is_anonymous'],
            'created_at' => $row['created_at']
        ];
    }

    $total = count($reviews);
    $averageRating = $total > 0 ? round($ratingSum / $total, 1) : 0;

    jsonResponse([
        'success' => true,
        'reviews' => $reviews,
        'stats' => [
            'total' => $total,
            'averageRating' => $averageRating,
            'verifiedCount' => $verifiedCount,
            'specialistsCount' => count($specialistIds)
        ]
    ]);
} catch (Throwable $error) {
    error_log('[reviews list] ' . $error->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'Не удалось загрузить отзывы. Попробуйте позже.'
    ], 500);
} finally {
    if (isset($conn)) {
        $conn->close();
    }
}
?>
