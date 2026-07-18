-- Базовая схема БД для дипломного проекта «Лучик».
-- Имя БД по умолчанию: luchik_db. Его можно изменить через переменную окружения LUCHIK_DB_NAME.

CREATE DATABASE IF NOT EXISTS luchik_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE luchik_db;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NULL,
  role ENUM('client','specialist','admin') NOT NULL DEFAULT 'client',
  avatar VARCHAR(500) NULL,
  is_blocked TINYINT(1) NOT NULL DEFAULT 0,
  is_online TINYINT(1) NOT NULL DEFAULT 0,
  last_seen DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_blocked_role (is_blocked, role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email_hash CHAR(64) NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_login_attempts_lookup (email_hash, ip_hash, attempted_at),
  INDEX idx_login_attempts_cleanup (attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=ascii COLLATE=ascii_bin;

CREATE TABLE IF NOT EXISTS specialists (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  specialization VARCHAR(500) NULL,
  description TEXT NULL,
  education TEXT NULL,
  experience INT UNSIGNED NOT NULL DEFAULT 0,
  price_per_hour INT UNSIGNED NOT NULL DEFAULT 0,
  rating DECIMAL(3,1) NOT NULL DEFAULT 0.0,
  reviews_count INT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_specialists_user (user_id),
  INDEX idx_specialists_active_rating (is_active, rating),
  CONSTRAINT fk_specialists_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL DEFAULT 'Индивидуальная консультация',
  price INT UNSIGNED NOT NULL DEFAULT 0,
  duration_minutes INT UNSIGNED NOT NULL DEFAULT 50,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO services (id, name, price, duration_minutes)
VALUES (1, 'Индивидуальная консультация', 0, 50)
ON DUPLICATE KEY UPDATE name = VALUES(name);

CREATE TABLE IF NOT EXISTS specialist_availability (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  specialist_id INT UNSIGNED NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL COMMENT '1 = понедельник, 7 = воскресенье',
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
  CONSTRAINT fk_specialist_availability_specialist FOREIGN KEY (specialist_id) REFERENCES specialists(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id INT UNSIGNED NOT NULL,
  specialist_id INT UNSIGNED NOT NULL COMMENT 'Хранит specialists.id',
  service_id INT UNSIGNED NULL DEFAULT 1,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  status ENUM('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending',
  notes TEXT NULL,
  active_slot TINYINT GENERATED ALWAYS AS (CASE WHEN status IN ('pending','confirmed') THEN 1 ELSE NULL END) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_appointments_client (client_id, appointment_date),
  INDEX idx_appointments_specialist_time (specialist_id, appointment_date, appointment_time),
  INDEX idx_appointments_status (status),
  UNIQUE KEY uq_appointments_specialist_active_slot (specialist_id, appointment_date, appointment_time, active_slot),
  UNIQUE KEY uq_appointments_client_active_slot (client_id, appointment_date, appointment_time, active_slot),
  CONSTRAINT fk_appointments_client FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_appointments_specialist FOREIGN KEY (specialist_id) REFERENCES specialists(id) ON DELETE CASCADE,
  CONSTRAINT fk_appointments_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  mood ENUM('great','good','normal','sad','anxious','tired') NOT NULL DEFAULT 'normal',
  content TEXT NOT NULL,
  anxiety_level TINYINT UNSIGNED NULL,
  energy_level TINYINT UNSIGNED NULL,
  sleep_quality ENUM('poor','normal','good') NULL,
  tags JSON NULL,
  important_for_session TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notes_user_created (user_id, created_at),
  INDEX idx_notes_mood (mood),
  CONSTRAINT chk_notes_anxiety CHECK (anxiety_level IS NULL OR anxiety_level BETWEEN 0 AND 10),
  CONSTRAINT chk_notes_energy CHECK (energy_level IS NULL OR energy_level BETWEEN 0 AND 10),
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  specialist_id INT UNSIGNED NOT NULL,
  appointment_id INT UNSIGNED NULL,
  rating TINYINT UNSIGNED NOT NULL,
  text TEXT NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_anonymous TINYINT(1) NOT NULL DEFAULT 0,
  active_review TINYINT GENERATED ALWAYS AS (CASE WHEN status IN ('pending','approved') THEN 1 ELSE NULL END) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reviews_user_specialist (user_id, specialist_id),
  INDEX idx_reviews_specialist_status (specialist_id, status, is_public),
  UNIQUE KEY uq_reviews_user_specialist_active (user_id, specialist_id, active_review),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_specialist FOREIGN KEY (specialist_id) REFERENCES specialists(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_threads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_user_id INT UNSIGNED NOT NULL,
  specialist_user_id INT UNSIGNED NULL,
  specialist_id INT UNSIGNED NULL,
  appointment_id INT UNSIGNED NULL,
  last_message_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_chat_threads_client (client_user_id),
  INDEX idx_chat_threads_specialist_user (specialist_user_id),
  INDEX idx_chat_threads_specialist (specialist_id),
  UNIQUE KEY uq_chat_threads_appointment (appointment_id),
  CONSTRAINT fk_chat_threads_client FOREIGN KEY (client_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_threads_specialist_user FOREIGN KEY (specialist_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_chat_threads_specialist FOREIGN KEY (specialist_id) REFERENCES specialists(id) ON DELETE SET NULL,
  CONSTRAINT fk_chat_threads_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  thread_id INT UNSIGNED NOT NULL,
  sender_user_id INT UNSIGNED NOT NULL,
  message_type ENUM('text','sticker','file') NOT NULL DEFAULT 'text',
  body TEXT NULL,
  sticker_key VARCHAR(80) NULL,
  file_url VARCHAR(500) NULL,
  file_name VARCHAR(255) NULL,
  file_mime VARCHAR(120) NULL,
  file_size INT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_messages_thread (thread_id, created_at),
  INDEX idx_chat_messages_sender (sender_user_id),
  CONSTRAINT fk_chat_messages_thread FOREIGN KEY (thread_id) REFERENCES chat_threads(id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS specialist_notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  specialist_user_id INT UNSIGNED NOT NULL,
  note_type VARCHAR(40) NOT NULL DEFAULT 'observe',
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_specialist_notes_user_created (specialist_user_id, created_at),
  CONSTRAINT fk_specialist_notes_user FOREIGN KEY (specialist_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reports (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  type VARCHAR(80) NOT NULL DEFAULT 'Вопрос',
  message TEXT NOT NULL,
  status ENUM('new','in_progress','resolved') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reports_status_created (status, created_at),
  INDEX idx_reports_user (user_id),
  CONSTRAINT fk_reports_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
