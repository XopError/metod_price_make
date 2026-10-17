# Методика ценообразования

Учебный проект анализа цен на пакеты автоуслуг. Исходное описание: Alex Borisov and Vladimir Vyatkin.

React + TypeScript + Vite; FastAPI + PostgreSQL; графики Plotly. Реализованы главная, создание клиентов/сделок, фильтры, сегменты, ценовые диапазоны и сравнения.

## Запуск

Из корня репозитория:

```sh
docker compose up --build -d
```

- Приложение: http://localhost:8080
- API и OpenAPI: http://localhost:8000/docs
- БД: localhost:5441, база/пользователь/пароль `pricing` — только локальный учебный стенд.

Миграции выполняются при запуске. Синтетический набор загружается один раз в пустую БД (`SEED_DEMO=true`). Порты доступны только на 127.0.0.1.

Начальный набор — **4 вымышленных клиента и 24 предложения** из `backend/fixture.json`. Это учебные данные, а не продажи заказчика. При проверках через интерфейс Codex добавил ещё две синтетические сделки: отказ за 15 500,30 ₽ для пакета A и покупку за 11 500,45 ₽ для пакета B. В серверном режиме они сохраняются в PostgreSQL после перезапуска контейнеров.

Источник **Демо** хранит данные в памяти и сбрасывается при перезагрузке; **Сервер** сохраняет в PostgreSQL. Кнопка «Показать» применяет пакет/срок/период. Фильтры таблицы не меняют знаменатели аналитики.

По умолчанию включён **Сервер**. Приложение работает без регистрации и авторизации — по решению пользователя.

## HTTPS на localhost

```sh
docker compose --profile https up --build -d
docker compose cp https:/data/caddy/pki/authorities/local/root.crt ./pricing-local-ca.crt
```

Адрес: https://localhost:8443. Caddy создаёт локальный центр сертификатов; его ключи хранятся только в Docker volume. На каждом новом компьютере нужно явно доверить его публичному сертификату. В PowerShell текущего пользователя:

```powershell
Import-Certificate -FilePath ./pricing-local-ca.crt -CertStoreLocation Cert:\CurrentUser\Root
```

Подтвердите системное окно доверия, если оно появится. На текущем ПК сертификат уже добавлен с разрешения пользователя и HTTPS проверен в браузере. Для нового Docker volume будет создан другой сертификат. Файлы сертификатов и закрытые ключи не коммитятся. [Как работает локальный HTTPS Caddy](https://caddyserver.com/docs/automatic-https#local-https).

HTTP :8080 остаётся доступен для локальной разработки. Все опубликованные порты привязаны к 127.0.0.1. Внешнего размещения нет: пользователь разрешил localhost, если Sites не поддерживает FastAPI/PostgreSQL.

Остановка без удаления данных: `docker compose stop`.

## Разработка

Python 3.13+, Node.js 22.12+ или 24. Из корня:

```sh
docker compose up -d db
python -m venv .venv
```

Активируйте окружение: `.venv\Scripts\Activate.ps1` в PowerShell либо `source .venv/bin/activate` в Linux/macOS. Затем:

```sh
python -m pip install -r backend/requirements.lock
python -m backend.migrate
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Для первоначального заполнения задайте `SEED_DEMO=true`. DATABASE_URL по умолчанию соответствует локальной БД Docker; его можно переопределить. В другом терминале:

```sh
cd frontend
npm ci
npm run dev
```

Адрес: http://localhost:5173. Vite перенаправляет `/api` на localhost:8000; nginx в Docker — на контейнер API.

## Проверки

```sh
python -m pytest backend -q
python -m backend.export_parity
cd frontend
npm test
npm run parity
npm run build
```

По умолчанию API-тесты используют временную SQLite. Для PostgreSQL создайте `docker compose exec db createdb -U pricing pricing_test` и задайте `TEST_DATABASE_URL=postgresql+psycopg://pricing:pricing@127.0.0.1:5441/pricing_test` перед pytest. Разрешены только имена `pricing_test*`: эта база очищается между тестами.

Проверены: 25 серверных тестов на PostgreSQL; на SQLite 24 прошли, один тест одновременного запуска процессов пропущен. Также прошли 8 клиентских тестов, 11 общих Python/TypeScript-примеров, production-сборка и сохранение сделки из браузера через HTTPS в PostgreSQL.

Повторить проверку нагрузки с установленными Python-зависимостями:

```sh
python -m backend.load_test --base https://localhost:8443 --ca ./pricing-local-ca.crt --rps 100 --seconds 10 --endpoints dashboard,analytics,deals,segments,comparisons --output load-test.json
```

Это тест GET-запросов с прогретыми расчётами. Подробности и границы результата: [проверка требований](documents/acceptance.md).

## Части и коммиты

**[Кто отвечает за какую задачу — участники, файлы и отдельные коммиты](TASKS.md).** В этом списке разделены персональные задачи и общие работы по интеграции/проверке.

| Задача | Основные файлы |
| --- | --- |
| #1, XopError | `documents/materials.md`, словарь, методика, вопросы и план пилота |
| #2, alekstur | `frontend/App.tsx`, `Provider.tsx`, `main.tsx`, `styles.css` |
| #3, XopError | `backend/segmentation.py`, `frontend/segmentation.ts`, `Segments.tsx` |
| #4, egorfedorov-dev | `backend/database.py`, `migrate.py`, `fixture.json` |
| #5, mkirillr | `backend/main.py`, `schemas.py`, `frontend/Deals.tsx` |
| #7, yrikk455-hash | `backend/analytics.py`, `frontend/analytics.ts`, `AnalyticsPage.tsx` |

Части сохранены отдельными коммитами; имена обозначают задачи, авторство аккаунтов не подменялось. [Контракты](documents/technical_contracts.md).

Методика demo-v1 требует согласования. Наблюдаемые доли не доказывают влияние цены и не определяют оптимальную цену. Используются синтетические данные. Требование ответа за 1–3 мс не выполнено; отдельная проверка Яндекс Браузера и нагрузка на большом наборе/при записи остаются открытыми. Статус требований: `documents/acceptance.md`. Статус исходных материалов: `documents/materials.md`, `documents/open_questions.md`.
