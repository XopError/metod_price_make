# egorfedorov-dev — хранение данных

**Issue:** [#4](https://github.com/Vladimir3339/metod_price_make/issues/4). **Задача:** PostgreSQL, миграции и репозитории.

## Вход

- От mkirillr: `{displayName}`, `DealCreate`, ключ повторной отправки.
- От yrikk455-hash/XopError: `Analysis`, ID исходных сделок и назначения сегментов.
- Поля и типы: [общий контракт](contracts_common.md).

## Выход

| Кому | Что передать |
| --- | --- |
| mkirillr | Создание/чтение клиентов и сделок → объект + `dataRevision` |
| yrikk455-hash | Полный снимок по `Scope` → `{deals: Deal[], revision}`; сохранение/чтение Analysis |
| XopError | Хранение сегментов с уникальностью `(analysisId, clientId)` |
| alekstur | Синтетические фикстуры и справочники |

Таблицы: `clients`, `products`, `deals`, `dataset_revision`, `idempotency_requests`, `analysis_runs`, `analysis_sources`, `segments`, `client_segments`. Цена и результат хранятся в сделке; показатели — в Analysis. Передать миграции и инструкцию запуска.

## Важно

- Связи через ID; цена — BIGINT с CHECK > 0; результат ограничен двумя значениями. Поля обязательны, кроме комментария и явно nullable полей расчёта.
- Создание сделки, ключ повтора и увеличение ревизии — одна транзакция. Создание клиента тоже увеличивает ревизию.
- Расчёт получает согласованный снимок целиком, без пагинации; Analysis сохраняется вместе с источниками и сегментами. Ключ кэша: Scope + revision + methodVersion.
- Проверить миграции, FK, полный откат ошибки, повтор POST без дублей и воспроизводимость расчёта.
