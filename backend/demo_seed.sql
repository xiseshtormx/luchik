-- Fictional demo data for local development and portfolio review.
USE luchik_db;

SET @demo_password = '$2y$10$o.4zu12nsGphvyYOiH0Yw.LqCd2JCM7mbJ43/44bjGbH.78Ko7raK';

INSERT INTO users (id, name, email, password, phone, role, avatar, is_blocked, is_online, last_seen)
VALUES
  (1001, 'Анна Петрова', 'specialist@luchik.demo', @demo_password, '+7 900 000-10-01', 'specialist', '/images/anna-petrova.jpg', 0, 1, NOW()),
  (1002, 'Дмитрий Кузнецов', 'dmitry@luchik.demo', @demo_password, '+7 900 000-10-02', 'specialist', '/images/dmitry-kuznetsov.jpg', 0, 0, NOW() - INTERVAL 25 MINUTE),
  (1003, 'Мария Иванова', 'maria@luchik.demo', @demo_password, '+7 900 000-10-03', 'specialist', '/images/maria-ivanova.jpg', 0, 0, NOW() - INTERVAL 2 HOUR),
  (1101, 'Елена Соколова', 'client@luchik.demo', @demo_password, '+7 900 000-11-01', 'client', NULL, 0, 0, NULL),
  (1102, 'Алексей Орлов', 'alexey@luchik.demo', @demo_password, NULL, 'client', NULL, 0, 0, NULL),
  (1103, 'Ольга Морозова', 'olga@luchik.demo', @demo_password, NULL, 'client', NULL, 0, 0, NULL),
  (1901, 'Администратор Лучика', 'admin@luchik.demo', @demo_password, NULL, 'admin', NULL, 0, 0, NULL)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  password = VALUES(password),
  role = VALUES(role),
  avatar = VALUES(avatar),
  is_blocked = 0;

INSERT INTO specialists (id, user_id, specialization, description, education, experience, price_per_hour, rating, reviews_count, is_active)
VALUES
  (2001, 1001, 'Тревожность, самооценка, личные границы', 'Помогает снизить внутреннее напряжение и вернуть устойчивость в повседневной жизни.', 'МГУ им. М. В. Ломоносова, факультет психологии; повышение квалификации по КПТ', 9, 3500, 4.9, 2, 1),
  (2002, 1002, 'Отношения, выгорание, жизненные перемены', 'Работает с трудными решениями, усталостью и поиском опоры в период перемен.', 'НИУ ВШЭ, психологическое консультирование; системная семейная терапия', 7, 3200, 4.8, 1, 1),
  (2003, 1003, 'Эмоции, принятие себя, кризисные состояния', 'Создаёт бережное пространство для разговора о чувствах и важных жизненных изменениях.', 'СПбГУ, клиническая психология; ACT и практики осознанности', 11, 4000, 5.0, 1, 1)
ON DUPLICATE KEY UPDATE
  specialization = VALUES(specialization),
  description = VALUES(description),
  education = VALUES(education),
  experience = VALUES(experience),
  price_per_hour = VALUES(price_per_hour),
  rating = VALUES(rating),
  reviews_count = VALUES(reviews_count),
  is_active = 1;

INSERT INTO specialist_availability (specialist_id, weekday, start_time, end_time, slot_interval_minutes, is_active)
VALUES
  (2001, 1, '10:00:00', '19:00:00', 90, 1),
  (2001, 3, '10:00:00', '19:00:00', 90, 1),
  (2001, 5, '10:00:00', '17:30:00', 90, 1),
  (2002, 2, '09:30:00', '18:30:00', 90, 1),
  (2002, 4, '09:30:00', '18:30:00', 90, 1),
  (2002, 6, '11:00:00', '17:00:00', 90, 1),
  (2003, 1, '12:00:00', '21:00:00', 90, 1),
  (2003, 3, '12:00:00', '21:00:00', 90, 1),
  (2003, 5, '12:00:00', '21:00:00', 90, 1)
ON DUPLICATE KEY UPDATE
  slot_interval_minutes = VALUES(slot_interval_minutes),
  is_active = 1;

INSERT INTO appointments (id, client_id, specialist_id, service_id, appointment_date, appointment_time, status, notes)
VALUES
  (3001, 1101, 2001, 1, CURDATE() + INTERVAL 3 DAY, '13:00:00', 'confirmed', 'Первая ознакомительная встреча'),
  (3002, 1102, 2002, 1, CURDATE() - INTERVAL 14 DAY, '16:00:00', 'completed', NULL),
  (3003, 1103, 2003, 1, CURDATE() - INTERVAL 9 DAY, '18:00:00', 'completed', NULL)
ON DUPLICATE KEY UPDATE
  appointment_date = VALUES(appointment_date),
  appointment_time = VALUES(appointment_time),
  status = VALUES(status);

INSERT INTO reviews (id, user_id, specialist_id, appointment_id, rating, text, status, is_public, is_verified, is_anonymous)
VALUES
  (4001, 1102, 2001, NULL, 5, 'Удалось лучше понять, откуда появляется тревога, и найти несколько рабочих способов поддержать себя.', 'approved', 1, 0, 0),
  (4002, 1103, 2001, NULL, 5, 'Анна очень внимательно слушает и помогает двигаться без давления, в комфортном темпе.', 'approved', 1, 0, 1),
  (4003, 1102, 2002, 3002, 5, 'После нескольких встреч стало проще замечать усталость и вовремя останавливаться.', 'approved', 1, 1, 0),
  (4004, 1103, 2003, 3003, 5, 'Очень спокойный и бережный формат. На встречах чувствовала уважение к своему темпу.', 'approved', 1, 1, 0)
ON DUPLICATE KEY UPDATE
  rating = VALUES(rating),
  text = VALUES(text),
  status = 'approved',
  is_public = 1,
  is_verified = 1;

INSERT INTO notes (id, user_id, mood, content, anxiety_level, energy_level, sleep_quality, tags, important_for_session, created_at)
VALUES
  (5001, 1101, 'good', 'Сегодня получилось спокойно закончить сложный разговор и не торопить себя с ответом.', 3, 7, 'good', JSON_ARRAY('границы', 'поддержка'), 1, NOW() - INTERVAL 1 DAY),
  (5002, 1101, 'anxious', 'Перед новой задачей появилось напряжение. Помогла короткая прогулка и пауза.', 7, 4, 'normal', JSON_ARRAY('работа', 'тревога'), 0, NOW() - INTERVAL 4 DAY)
ON DUPLICATE KEY UPDATE
  mood = VALUES(mood),
  content = VALUES(content),
  anxiety_level = VALUES(anxiety_level),
  energy_level = VALUES(energy_level),
  sleep_quality = VALUES(sleep_quality),
  tags = VALUES(tags),
  important_for_session = VALUES(important_for_session);
