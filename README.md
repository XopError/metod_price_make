# Методика ценообразования

Учебный проект анализа цен на пакеты автоуслуг. Исходное описание: Alex Borisov and Vladimir Vyatkin.

React + TypeScript + Vite; FastAPI + PostgreSQL; графики Plotly. Реализованы главная, создание клиентов, добавление/изменение/удаление сделок с историей, фильтры, сортировка, сегменты, ценовые диапазоны и сравнения.

## Структура проекта

- `backend/main.py` собирает одно приложение FastAPI. В `backend/modules/` три модуля: `sales` (клиенты, пакеты и сделки), `analytics` (расчёты, сегменты и сравнения) и `audit` (журнал действий). У каждого модуля свои маршруты и прикладная логика.
- `backend/storage/` содержит модели PostgreSQL, общие транзакции и миграции. Сделки записывают события журнала в той же транзакции. Для фильтра по сегменту приложение передаёт модулю сделок функцию чтения аналитики.
- `backend/tests/` содержит автоматические тесты, а `backend/scripts/` — инструменты проверки нагрузки и сверки расчётов. Эти каталоги не входят в образ API.
- `frontend/src/pages/` содержит страницы `Dashboard`, `Deals`, `Analytics` и `Segments`. В каждой папке лежат компонент страницы и файл `.module.css`. Общие компоненты находятся в `src/components/`, Redux-хранилище — в `src/store/`, подключение приложения — в `src/app/`, доступ к данным — в `src/data/`, типы и расчёты деморежима — в `src/domain/`. Тесты находятся в `frontend/tests/`.

## Управление состоянием

Общие данные, режим Демо/Сервер, параметры выборки, фильтры, загрузка и ошибки находятся в Redux Toolkit (`src/store/pricingSlice.ts`). `configureStore` подключён через React Redux Provider в `src/main.tsx`. Компоненты читают данные через типизированные селекторы и отправляют actions через dispatch. Асинхронные thunks загружают согласованную ревизию и обновляют данные после CRUD. Поля форм, раскрытие истории и выбор графика остаются локальными состояниями страниц.

Интеграция Redux DevTools включена в режиме разработки и в локальной Docker-сборке через build-аргумент `VITE_REDUX_DEVTOOLS=true` из Compose. При установленном расширении обновите страницу после открытия инструментов разработчика и выберите хранилище «Методика ценообразования» во вкладке Redux. Для проверки выберите Демо, примените фильтр и проследите actions `pricing/*` и обновление `pricing.data`. После изменения флага пересоберите фронтенд командой `docker compose up -d --build web`. Значение `VITE_REDUX_DEVTOOLS=false` отключает интеграцию при сборке для другого окружения.

Материалы курса — [Стейт менеджеры](https://buildin.ai/share/e9533b80-7933-465b-aa23-435a01475935) и [Гайд по внедрению RTK](https://buildin.ai/share/27d9ed82-06af-4b89-afb5-9c414713daa7).

## Запуск

Из корня репозитория:

```sh
docker compose up --build -d
```

- Приложение: http://localhost:8080
- API и OpenAPI: http://localhost:8000/docs
- БД: localhost:5441, база/пользователь/пароль `pricing` — только локальный учебный стенд.

Миграции выполняются при запуске. Синтетический набор загружается один раз в пустую БД (`SEED_DEMO=true`). Порты доступны только на 127.0.0.1.

Начальный набор — **4 вымышленных клиента и 24 предложения** из `backend/storage/fixture.json`. Это учебные данные, а не продажи заказчика. При проверках через интерфейс Codex добавил ещё две синтетические сделки: отказ за 15 500,30 ₽ для пакета A и покупку за 11 500,45 ₽ для пакета B. В серверном режиме они сохраняются в PostgreSQL после перезапуска контейнеров.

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
python -m backend.storage.migrate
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
python -m pytest backend/tests -q
python -m backend.scripts.export_parity
cd frontend
npm test
npm run parity
npm run build
```

По умолчанию API-тесты используют временную SQLite. Для PostgreSQL создайте `docker compose exec db createdb -U pricing pricing_test` и задайте `TEST_DATABASE_URL=postgresql+psycopg://pricing:pricing@127.0.0.1:5441/pricing_test` перед pytest. Разрешены только имена `pricing_test*`: эта база очищается между тестами.

Проверены 34 серверных теста (PostgreSQL, включая сохранение данных при миграции старой схемы на SQLite), 11 клиентских тестов и 11 общих Python/TypeScript-примеров. Docker production-сборка прошла. Через HTTPS в браузере проверены создание, изменение, удаление, история, комбинированные фильтры, сброс, графики и сравнение групп при 1280×720.

Повторить проверку нагрузки с установленными Python-зависимостями:

```sh
python -m backend.scripts.load_test --base https://localhost:8443 --ca ./pricing-local-ca.crt --rps 100 --seconds 10 --endpoints dashboard,analytics,deals --output load-test.json
```

Это тест GET-запросов с прогретыми расчётами. Подробности и границы результата: [проверка требований](documents/acceptance.md).

## Ответственные и передача проекта

[TASKS.md](TASKS.md) сопоставляет 16 задач с реальными GitHub Issues. [OWNERSHIP.json](OWNERSHIP.json) задаёт одного ответственного на каждый файл, [CODEOWNERS](CODEOWNERS) — проверяющих. Issues XopError #1/#3/#6 не изменены; его новый файл требований сохранён.

```text
python handoff.py --check
python handoff.py --export ../participant-packs
```

Получаются отдельные архивы alekstur, mkirillr, egorfedorov-dev, yrikk455-hash и XopError. Текущие коммиты внесены Codex через alekstur. Участники делают дальнейшие коммиты самостоятельно из своих аккаунтов; история и авторство не переписываются.

[Краткие контракты](documents/technical_contracts.md) · [Проверка ФТ/НФТ и замеры](documents/acceptance.md) · [Правила расчётов](documents/calculation_rules.md).

Нагрузка проверена на трёх критических GET-эндпойнтах при 100 rps на 10 000 сделок и отдельно через HTTPS на текущей базе. Смешанный тест: 90 чтений и 10 добавлений в секунду. Допустимое время ответа пока не задано: «1–3» означает количество эндпойнтов. Целевые версии выбраны по поручению пользователя: Chrome 155+ и Яндекс Браузер 26.8+, Windows 10/11, 1280×720 и выше. Яндекс 26.8.5.811 проверен; отдельная проверка Chrome заблокирована инструментом запуска. [Подробности](documents/browser_support.md).

Методика empirical-v2 оценивает наблюдаемую вероятность покупки по диапазонам цены. Формулы требуют согласования в исходной задаче XopError; результаты не доказывают причинное влияние цены и не задают оптимальную цену.
