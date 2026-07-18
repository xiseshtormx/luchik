<?php
require_once __DIR__ . '/auth.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Метод не поддерживается'], JSON_UNESCAPED_UNICODE);
    exit();
}

require_once 'database.php';

function jsonResponse(array $payload, int $code = 200): void {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function getTextLength($value): int {
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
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

function prepareOrFail(mysqli $conn, string $sql, string $label): mysqli_stmt {
    $stmt = $conn->prepare($sql);

    if (!$stmt) {
        throw new Exception("Не удалось выполнить действие: {$label}");
    }

    return $stmt;
}

function assertReviewsSchema(mysqli $conn): void {
    if (!tableExists($conn, 'reviews')) {
        throw new Exception('Сервис отзывов временно недоступен');
    }

    $requiredColumns = [
        'user_id',
        'specialist_id',
        'appointment_id',
        'rating',
        'text',
        'status',
        'is_public',
        'is_verified',
        'is_anonymous',
        'created_at'
    ];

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

    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        throw new Exception('Некорректный JSON-запрос');
    }

    $userId = luchik_assert_same_user(isset($data['user_id']) ? (int)$data['user_id'] : null);

    $specialistId = (int)($data['specialist_id'] ?? 0);
    $rating = (int)($data['rating'] ?? 0);
    $text = trim((string)($data['text'] ?? ''));
    $isAnonymous = !empty($data['is_anonymous']) ? 1 : 0;

    if ($userId <= 0) {
        jsonResponse(['success' => false, 'message' => 'Чтобы оставить отзыв, необходимо войти в аккаунт']);
    }

    if ($specialistId <= 0) {
        jsonResponse(['success' => false, 'message' => 'Выберите специалиста']);
    }

    if ($rating < 1 || $rating > 5) {
        jsonResponse(['success' => false, 'message' => 'Оценка должна быть от 1 до 5']);
    }

    if (getTextLength($text) < 20 || getTextLength($text) > 1200) {
        jsonResponse(['success' => false, 'message' => 'Отзыв должен быть от 20 до 1200 символов']);
    }

    $userStmt = prepareOrFail($conn, "SELECT id, role FROM users WHERE id = ?", 'проверка пользователя');
    $userStmt->bind_param('i', $userId);
    $userStmt->execute();
    $userResult = $userStmt->get_result();

    $reviewUser = $userResult->fetch_assoc();
    if (!$reviewUser) {
        jsonResponse(['success' => false, 'message' => 'Не удалось подтвердить вход. Войдите в аккаунт ещё раз.']);
    }
    if (($reviewUser['role'] ?? '') !== 'client') {
        jsonResponse(['success' => false, 'message' => 'Отзывы о консультациях доступны клиентам сервиса'], 403);
    }

    $hasSpecialistIsActive = columnExists($conn, 'specialists', 'is_active');
    $specialistSql = $hasSpecialistIsActive
        ? "SELECT id, user_id FROM specialists WHERE id = ? AND is_active = 1"
        : "SELECT id, user_id FROM specialists WHERE id = ?";

    $specialistStmt = prepareOrFail($conn, $specialistSql, 'проверка специалиста');
    $specialistStmt->bind_param('i', $specialistId);
    $specialistStmt->execute();
    $specialistResult = $specialistStmt->get_result();
    $specialist = $specialistResult->fetch_assoc();

    if (!$specialist) {
        jsonResponse(['success' => false, 'message' => 'Специалист не найден или пока недоступен']);
    }

    $specialistUserId = (int)($specialist['user_id'] ?? 0);

    $duplicateStmt = prepareOrFail($conn, "
        SELECT id FROM reviews
        WHERE user_id = ? AND specialist_id = ? AND status IN ('pending', 'approved')
        LIMIT 1
    ", 'проверка повторного отзыва');
    $duplicateStmt->bind_param('ii', $userId, $specialistId);
    $duplicateStmt->execute();
    $duplicateResult = $duplicateStmt->get_result();

    if ($duplicateResult->num_rows > 0) {
        jsonResponse([
            'success' => false,
            'message' => 'Вы уже оставляли отзыв этому специалисту. После проверки он появится на странице, если соответствует правилам сервиса.'
        ]);
    }

    $appointmentId = null;
    $isVerified = 0;

    if (tableExists($conn, 'appointments')
        && columnExists($conn, 'appointments', 'client_id')
        && columnExists($conn, 'appointments', 'specialist_id')) {

        $appointmentSql = "
            SELECT id FROM appointments
            WHERE client_id = ?
              AND (specialist_id = ? OR specialist_id = ?)
        ";

        if (columnExists($conn, 'appointments', 'status')) {
            $appointmentSql .= " AND status = 'completed'";
        }

        if (columnExists($conn, 'appointments', 'appointment_date')) {
            $appointmentSql .= " ORDER BY appointment_date DESC";
            if (columnExists($conn, 'appointments', 'appointment_time')) {
                $appointmentSql .= ", appointment_time DESC";
            }
        } else {
            $appointmentSql .= " ORDER BY id DESC";
        }

        $appointmentSql .= " LIMIT 1";

        $appointmentStmt = prepareOrFail($conn, $appointmentSql, 'проверка записи пользователя');
        $appointmentStmt->bind_param('iii', $userId, $specialistId, $specialistUserId);
        $appointmentStmt->execute();
        $appointmentResult = $appointmentStmt->get_result();
        $appointment = $appointmentResult->fetch_assoc();

        if ($appointment) {
            $appointmentId = (int)$appointment['id'];
            $isVerified = 1;
        }
    }

    $status = 'pending';
    $isPublic = 0;

    $insertStmt = prepareOrFail($conn, "
        INSERT INTO reviews
            (user_id, specialist_id, appointment_id, rating, text, status, is_public, is_verified, is_anonymous, created_at)
        VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    ", 'сохранение отзыва');

    $insertStmt->bind_param(
        'iiiissiii',
        $userId,
        $specialistId,
        $appointmentId,
        $rating,
        $text,
        $status,
        $isPublic,
        $isVerified,
        $isAnonymous
    );

    if (!$insertStmt->execute()) {
        throw new Exception('Не удалось отправить отзыв');
    }

    jsonResponse([
        'success' => true,
        'message' => $isVerified
            ? 'Спасибо! Отзыв отправлен на проверку. После проверки он появится на странице.'
            : 'Спасибо! Отзыв отправлен на проверку. После проверки он появится на странице, если соответствует правилам сервиса.',
        'review_id' => $conn->insert_id,
        'is_verified' => $isVerified
    ]);
} catch (Throwable $error) {
    error_log('[reviews submit] ' . $error->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'Не удалось отправить отзыв. Попробуйте позже.'
    ], 500);
} finally {
    if (isset($conn)) {
        $conn->close();
    }
}
?>
