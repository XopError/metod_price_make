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

Источник **Демо** хранит данные в памяти и сбрасывается при перезагрузке; **Сервер** сохраняет в PostgreSQL. Кнопка «Показать» применяет пакет/срок/период. Фильтры таблицы не меняют знаменатели аналитики.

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

Проверены: 23 серверных теста на SQLite и PostgreSQL, 8 клиентских тестов, 11 общих Python/TypeScript-примеров, production-сборка и добавление сделки в обоих режимах через браузер.

## Части и коммиты

| Задача | Основные файлы |
| --- | --- |
| #1, XopError | `documents/materials.md`, словарь, методика, вопросы и план пилота |
| #2, alekstur | `frontend/App.tsx`, `Provider.tsx`, `main.tsx`, `styles.css` |
| #3, XopError | `backend/segmentation.py`, `frontend/segmentation.ts`, `Segments.tsx` |
| #4, egorfedorov-dev | `backend/database.py`, `migrate.py`, `fixture.json` |
| #5, mkirillr | `backend/main.py`, `schemas.py`, `frontend/Deals.tsx` |
| #7, yrikk455-hash | `backend/analytics.py`, `frontend/analytics.ts`, `AnalyticsPage.tsx` |

Части сохранены отдельными коммитами; имена обозначают задачи, авторство аккаунтов не подменялось. [Контракты](documents/technical_contracts.md).

Методика demo-v1 требует согласования. Наблюдаемые доли не доказывают влияние цены и не определяют оптимальную цену. Используются только синтетические данные. Авторизация, HTTPS внешнего стенда и подтверждение 100 rps ещё не реализованы. Статус разбора исходных материалов и вопросы указаны в `documents/materials.md` и `documents/open_questions.md`.
