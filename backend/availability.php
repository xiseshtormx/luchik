<?php

function luchik_booking_timezone(): DateTimeZone {
    static $timezone = null;
    if ($timezone instanceof DateTimeZone) return $timezone;

    try {
        $timezone = new DateTimeZone(getenv('LUCHIK_TIMEZONE') ?: 'Europe/Moscow');
    } catch (Throwable $error) {
        $timezone = new DateTimeZone('Europe/Moscow');
    }

    return $timezone;
}

function luchik_default_booking_slots(): array {
    return ['10:00', '11:30', '13:00', '15:00', '16:30', '18:00'];
}

function luchik_booking_validation_error(string $date, string $time): ?string {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !preg_match('/^\d{2}:\d{2}$/', $time)) {
        return 'Некорректная дата или время.';
    }

    $timezone = luchik_booking_timezone();
    $selected = DateTimeImmutable::createFromFormat('!Y-m-d H:i', "{$date} {$time}", $timezone);
    $errors = DateTimeImmutable::getLastErrors();

    if (!$selected || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))) {
        return 'Некорректная дата или время.';
    }

    $now = new DateTimeImmutable('now', $timezone);
    $latestDate = $now->setTime(23, 59)->modify('+60 days');

    if ($selected <= $now) return 'Нельзя записаться на прошедшее время.';
    if ($selected > $latestDate) return 'Запись доступна не более чем на 60 дней вперёд.';

    return null;
}

function luchik_schedule_slots(mysqli $conn, int $specialistId, string $date): array {
    if (!luchik_table_exists($conn, 'specialist_availability')) {
        return luchik_default_booking_slots();
    }

    $weekday = (int)(new DateTimeImmutable($date, luchik_booking_timezone()))->format('N');
    $stmt = $conn->prepare(
        'SELECT start_time, end_time, slot_interval_minutes
         FROM specialist_availability
         WHERE specialist_id = ? AND weekday = ? AND is_active = 1
         ORDER BY start_time ASC'
    );
    if (!$stmt) return luchik_default_booking_slots();

    $stmt->bind_param('ii', $specialistId, $weekday);
    $stmt->execute();
    $result = $stmt->get_result();
    $rows = [];
    while ($row = $result->fetch_assoc()) $rows[] = $row;
    $stmt->close();

    if (!$rows) {
        $anySchedule = $conn->prepare('SELECT id FROM specialist_availability WHERE specialist_id = ? AND is_active = 1 LIMIT 1');
        if (!$anySchedule) return luchik_default_booking_slots();
        $anySchedule->bind_param('i', $specialistId);
        $anySchedule->execute();
        $hasConfiguredSchedule = (bool)$anySchedule->get_result()?->fetch_assoc();
        $anySchedule->close();
        return $hasConfiguredSchedule ? [] : luchik_default_booking_slots();
    }

    $slots = [];
    $timezone = luchik_booking_timezone();
    foreach ($rows as $row) {
        $start = substr((string)$row['start_time'], 0, 5);
        $end = substr((string)$row['end_time'], 0, 5);
        $interval = max(30, min(240, (int)($row['slot_interval_minutes'] ?? 90)));
        $cursor = new DateTimeImmutable("{$date} {$start}", $timezone);
        $finish = new DateTimeImmutable("{$date} {$end}", $timezone);

        while ($cursor < $finish) {
            $slots[] = $cursor->format('H:i');
            $cursor = $cursor->modify("+{$interval} minutes");
        }
    }

    $slots = array_values(array_unique($slots));
    sort($slots);
    return $slots;
}

function luchik_available_slots(mysqli $conn, int $specialistId, string $date): array {
    $slots = luchik_schedule_slots($conn, $specialistId, $date);
    if (!$slots) return [];

    $stmt = $conn->prepare(
        "SELECT TIME_FORMAT(appointment_time, '%H:%i') AS booked_time
         FROM appointments
         WHERE specialist_id = ? AND appointment_date = ?
           AND status IN ('pending', 'confirmed')"
    );
    $booked = [];
    if ($stmt) {
        $stmt->bind_param('is', $specialistId, $date);
        $stmt->execute();
        $result = $stmt->get_result();
        while ($row = $result->fetch_assoc()) $booked[] = (string)$row['booked_time'];
        $stmt->close();
    }

    $now = new DateTimeImmutable('now', luchik_booking_timezone());
    return array_values(array_filter($slots, function (string $slot) use ($booked, $date, $now): bool {
        if (in_array($slot, $booked, true)) return false;
        return new DateTimeImmutable("{$date} {$slot}", luchik_booking_timezone()) > $now;
    }));
}
