# Контракт участника egorfedorov-dev

**Зона ответственности:** Хранилище, миграции и репозитории.
**Проект:** Vladimir3339/metod_price_make. **Ветка:** web_prog. **Дата:** 17 октября 2026 года.

Это персональный технический контракт для реализации. [Общие архитектура, DTO и API](contracts_common.md) являются его обязательной частью. [Оглавление всех контрактов](technical_contracts.md). Формулы demo-v1 — предложение для демо, а не утверждённая методика заказчика.

## Что получаю

От mkirillr — DealCreate/создание клиента; от yrikk455-hash — Analysis, источники и параметры расчёта; от XopError — ClientSegment и описание методики. Все форматы заданы общими DTO.

## Что передаю команде

mkirillr — репозитории записи/чтения, атомарность и идемпотентность; yrikk455-hash — полный согласованный снимок и сохранение Analysis; XopError — хранение сегментов без дублей; alekstur — синтетические фикстуры/справочники.

## Мои файлы реализации

`backend/app/repositories/*`, модели backend и `backend/migrations/*`; демо-фикстуры согласованного формата для frontend.

## Граница интеграции

Передаёт внутренние интерфейсы репозиториев, а не отдельный публичный HTTP API. HTTP-схемы и единицы определены общим контрактом; API записи собирает mkirillr, аналитические роуты — yrikk455-hash. Снимок для расчёта всегда полный и не равен одной странице списка сделок.

## Issue #4 — Реализовать структуру хранения данных

**Исполнитель:** `egorfedorov-dev`. **Потребители:** #5, #7, #3. **Требования:** ФТ-1, ФТ-2, ФТ-4, ФТ-8; Issue явно включает миграции, цены, результаты, показатели и связи.

**Передача:** SQLAlchemy-модели/репозитории и Alembic-миграции в backend; для демо — фикстуры той же структуры. Это выбор реализации контракта, не описание уже установленного backend.

| Таблица | Поля/ограничения |
| --- | --- |
| `clients` | `id UUID PK`, `display_name VARCHAR(120) NOT NULL`; имя не UNIQUE |
| `products` | `key VARCHAR(64) PK`, `name VARCHAR(120) NOT NULL`; ключ из согласованного справочника |
| `deals` | `id UUID PK`, FK `client_id -> clients`, FK `product_key -> products`, `term_months SMALLINT CHECK 1..120`, `currency CHECK = 'RUB'`, `price_minor BIGINT CHECK 1..1000000000000`, `outcome CHECK IN ('purchase','refusal')`, `occurred_on DATE`, `comment VARCHAR(1000) NULL`, `created_at TIMESTAMPTZ` |
| `dataset_revision` | одна строка `id=1`, `revision BIGINT`; общий источник ревизии |
| `idempotency_requests` | `key VARCHAR(128) PK`, `payload_hash`, FK `deal_id`, `response_revision`; результат успешного POST хранится до конца жизненного цикла MVP |
| `analysis_runs` | `id UUID PK`, `scope_json JSONB`, `scope_key` (хеш канонического Scope), `data_revision`, `method_version`, `parameters_json JSONB`, `computed_at TIMESTAMPTZ`, `result_json JSONB`; UNIQUE(scope_key, data_revision, method_version) |
| `analysis_sources` | FK `analysis_id`, FK `deal_id`, составной PK; полный набор исходных сделок расчёта |
| `segments` | `code PK`, `name`; seed low/medium/high/insufficient_data |
| `client_segments` | FK `analysis_id`, FK `client_id`, FK `segment_code`, `score NULL`, `reason NULL`, `deals_count`; UNIQUE(analysis_id, client_id) |

Цена и результат хранятся в строке сделки как значения предложения; отдельный справочник цен не нужен. Рассчитанные показатели хранятся в `analysis_runs.result_json` вместе с версией и параметрами. Для SQL-выборки сегментов используется `client_segments`; JSON и строки сегментов записываются одной транзакцией. Исходные сделки в MVP неизменяемы; поэтому source IDs + revision воспроизводимы. При будущем редактировании потребуется версионирование исходных записей до добавления PATCH/DELETE.

Индексы: deals `(product_key, term_months, currency, occurred_on)`, `(client_id)`, `(outcome, price_minor)`; client_segments `(analysis_id, segment_code, client_id)`. FK не каскадно удаляют исторические данные.

**Интерфейс репозиториев:**

```text
ClientRepository.list(search, offset, limit) -> Page<Client>
ClientRepository.create(displayName, transaction) -> Client
DealRepository.list(query, snapshot) -> Page<Deal>
DealRepository.create(input, idempotencyKey, transaction) -> {deal, revision}
DatasetRepository.snapshot(scope) -> {revision, deals} // полный набор, без пагинации
AnalysisRepository.find(scopeKey, revision, methodVersion) -> Analysis | None
AnalysisRepository.save(analysis, sources, assignments, transaction) -> Analysis
```

Запись сделки, успешный ключ идемпотентности и увеличение revision атомарны; ошибка не оставляет ни одной из этих записей. Параллельные записи сериализуются на строке dataset_revision; ключ уникален. Создание клиента тоже увеличивает revision. Расчёт читает ревизию и сделки в одном согласованном снимке PostgreSQL REPEATABLE READ. Сохранение старого снимка допускается, но он остаётся помечен своей ревизией и не выдаётся за новый. Конкурентное сохранение одинакового расчёта возвращает существующий результат по UNIQUE, не дублирует сегменты.

**Приёмка:** upgrade на чистой PostgreSQL создаёт все связи/ограничения; downgrade в тестовой БД откатывает миграцию; тестовые покупки и отказы читаются обратно без потери копеек; неверный FK/outcome/price отклоняется; транзакция откатывается целиком; два одинаковых POST не создают два Deal; старый Analysis воспроизводится; в сегментах нет дублей. Команда запуска миграций и версия PostgreSQL фиксируются в README backend при реализации.

## Что сдаю при завершении

Передать миграции upgrade/downgrade, модели, ограничения/FK/индексы, репозитории, seed-справочники и описание запуска PostgreSQL. Продемонстрировать атомарную запись, параллельный повтор POST и воспроизводимость сохранённого расчёта.

Изменение общего DTO, единиц или формул согласуется со смежными участниками и сопровождается обновлением общего контракта и примеров. Текущая задача — документация; перечисленные исходники создаются при реализации соответствующих Issues.
