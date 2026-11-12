# Обмен данными

React + TypeScript + Vite → PricingProvider → HttpGateway → FastAPI → PostgreSQL.
DemoGateway реализует тот же интерфейс в памяти. Авторизации нет.

Точные типы: [frontend/src/domain/contracts.ts](../frontend/src/domain/contracts.ts). Проверка запросов: [backend/common/schemas.py](../backend/common/schemas.py). Интерактивная схема: /docs API.

- id — UUID. Цена priceMinor — целое число копеек, 1..10¹². Валюта RUB.
- Scope: productKey, termMonths (1..120), currency, необязательные dateFrom/dateTo.
- DealCreate: Scope без периода + clientId, priceMinor, outcome (purchase/refusal), occurredOn (YYYY-MM-DD), comment (до 1000).
- Deal: поля создания + id, createdAt, updatedAt, version.
- Page: items, total, offset, limit (1..100).
- Analysis: id, scope, dataRevision, methodVersion, sourceDealIds, summary, priceBins, segments, segmentSummary, groupAnalyses, сигналы роста отказов. Доли 0..1, null — нет данных.
- Ошибка: error {code, message, fields, requestId}. 422 — ввод, 409 — дубликат/конфликт, 404 — нет записи, 500 — сбой.

| Запрос /api/v1 | Вход | Выход |
| --- | --- | --- |
| GET products / clients | Поиск и страница для clients | items / Page + dataRevision |
| POST clients | displayName | client, dataRevision |
| GET deals | Scope + фильтры AND + sortBy/direction + страница | Page, dataRevision |
| POST deals | DealCreate, Idempotency-Key | deal, dataRevision; 201 |
| PUT deals/{id} | DealCreate + expectedVersion | deal, dataRevision |
| DELETE deals/{id} | expectedVersion в query | deletedId, dataRevision |
| GET deals/{id}/history | id | items версий, включая удалённые |
| GET dashboard / analytics | Scope | {analysis,dataRevision} / Analysis |
| GET segments / comparisons | Scope + страница / группы и сортировка | items + analysisId, dataRevision |
| GET analyses/{id}/sources | Страница | Снимки исходных сделок на момент расчёта |
| GET activity | Страница | Аудит успешных изменений |

Фильтры таблицы не меняют знаменатель аналитики. CRUD повышает dataRevision и обновляет зависимые результаты. Расчёты empirical-v2 и их исходники не перезаписываются. [Формулы и ограничения](calculation_rules.md).
