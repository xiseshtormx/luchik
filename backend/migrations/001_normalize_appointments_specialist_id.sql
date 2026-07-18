-- Миграция для старых записей, где appointments.specialist_id мог хранить users.id специалиста.
-- После выполнения appointments.specialist_id будет хранить specialists.id.

UPDATE appointments a
JOIN specialists s ON s.user_id = a.specialist_id
LEFT JOIN specialists existing_specialist ON existing_specialist.id = a.specialist_id
SET a.specialist_id = s.id
WHERE existing_specialist.id IS NULL;
