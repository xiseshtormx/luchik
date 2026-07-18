# Contributing

1. Create a branch from `main`.
2. Install frontend dependencies with `npm ci --prefix frontend`.
3. Run `npm run lint`, `npm test`, and `npm run build`.
4. Lint backend files with `php -l backend/<file>.php`.
5. Keep database changes in `backend/migrations` and update `backend/database_schema.sql` for clean installs.

Do not commit `.env` files, database dumps, archives, session data, avatars, chat attachments, or any real personal information.
