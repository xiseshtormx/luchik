-- Перед применением сделайте резервную копию БД.
-- Миграция нормализует конфликтующие активные записи, добавляет реальные расписания
-- и защищает один слот от повторного бронирования на уровне БД.

UPDATE appointments a
JOIN (
  SELECT specialist_id, appointment_date, appointment_time, MIN(id) AS keep_id
  FROM appointments
  WHERE status IN ('pending', 'confirmed')
  GROUP BY specialist_id, appointment_date, appointment_time
  HAVING COUNT(*) > 1
) duplicates
  ON duplicates.specialist_id = a.specialist_id
 AND duplicates.appointment_date = a.appointment_date
 AND duplicates.appointment_time = a.appointment_time
SET a.status = 'cancelled'
WHERE a.status IN ('pending', 'confirmed') AND a.id <> duplicates.keep_id;

UPDATE appointments a
JOIN (
  SELECT client_id, appointment_date, appointment_time, MIN(id) AS keep_id
  FROM appointments
  WHERE status IN ('pending', 'confirmed')
  GROUP BY client_id, appointment_date, appointment_time
  HAVING COUNT(*) > 1
) duplicates
  ON duplicates.client_id = a.client_id
 AND duplicates.appointment_date = a.appointment_date
 AND duplicates.appointment_time = a.appointment_time
SET a.status = 'cancelled'
WHERE a.status IN ('pending', 'confirmed') AND a.id <> duplicates.keep_id;

ALTER TABLE appointments
  ADD COLUMN active_slot TINYINT
    GENERATED ALWAYS AS (CASE WHEN status IN ('pending','confirmed') THEN 1 ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_appointments_specialist_active_slot
    (specialist_id, appointment_date, appointment_time, active_slot),
  ADD UNIQUE KEY uq_appointments_client_active_slot
    (client_id, appointment_date, appointment_time, active_slot);

CREATE TABLE specialist_availability (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  specialist_id INT UNSIGNED NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_interval_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_specialist_availability_period (specialist_id, weekday, start_time, end_time),
  INDEX idx_specialist_availability_lookup (specialist_id, weekday, is_active),
  CONSTRAINT chk_specialist_availability_weekday CHECK (weekday BETWEEN 1 AND 7),
  CONSTRAINT chk_specialist_availability_interval CHECK (slot_interval_minutes BETWEEN 30 AND 240),
  CONSTRAINT chk_specialist_availability_range CHECK (start_time < end_time),
  CONSTRAINT fk_specialist_availability_specialist
    FOREIGN KEY (specialist_id) REFERENCES specialists(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE reviews r
JOIN (
  SELECT user_id, specialist_id, MIN(id) AS keep_id
  FROM reviews
  WHERE status IN ('pending', 'approved')
  GROUP BY user_id, specialist_id
  HAVING COUNT(*) > 1
) duplicates
  ON duplicates.user_id = r.user_id AND duplicates.specialist_id = r.specialist_id
SET r.status = 'rejected', r.is_public = 0
WHERE r.status IN ('pending', 'approved') AND r.id <> duplicates.keep_id;

ALTER TABLE reviews
  ADD COLUMN active_review TINYINT
    GENERATED ALWAYS AS (CASE WHEN status IN ('pending','approved') THEN 1 ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_reviews_user_specialist_active (user_id, specialist_id, active_review);
