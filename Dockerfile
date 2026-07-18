FROM node:22-alpine AS frontend-build

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM php:8.2-apache

RUN docker-php-ext-install mysqli \
    && a2enmod headers rewrite expires

COPY docker/apache-luchik.conf /etc/apache2/sites-available/000-default.conf
COPY backend/ /var/www/html/backend/
COPY uploads/avatars/.htaccess /var/www/html/uploads/avatars/.htaccess
COPY --from=frontend-build /app/frontend/dist/ /var/www/html/

RUN mkdir -p /var/www/html/uploads/avatars /var/www/html/backend/storage/chat \
    && chown -R www-data:www-data /var/www/html/uploads /var/www/html/backend/storage

EXPOSE 80

HEALTHCHECK --interval=20s --timeout=5s --start-period=20s --retries=5 \
  CMD php -r "exit(@file_get_contents('http://127.0.0.1/backend/health.php') === false ? 1 : 0);"
