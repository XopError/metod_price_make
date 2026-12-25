# Берём Node.js для сборки фронтенда
FROM node:24-alpine AS build
# Выбираем рабочую папку сборки
WORKDIR /app
# Копируем список зависимостей
COPY frontend/package*.json ./
# Устанавливаем зафиксированные зависимости
RUN npm ci
# Копируем исходный код фронтенда
COPY frontend/ ./
# Задаём флаг отладки для сборки
ARG VITE_REDUX_DEVTOOLS=false
# Передаём флаг отладки в Vite
ENV VITE_REDUX_DEVTOOLS=${VITE_REDUX_DEVTOOLS}
# Проверяем TypeScript и собираем сайт
RUN npm run build
# Берём nginx для выдачи готового сайта
FROM nginx:alpine
# Копируем настройки веб-сервера
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
# Переносим готовые HTML, CSS и JavaScript
COPY --from=build /app/dist /usr/share/nginx/html
# Объявляем порт веб-сервера
EXPOSE 80
