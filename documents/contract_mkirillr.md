# mkirillr — добавление сделок

**Issue:** [#5](https://github.com/Vladimir3339/metod_price_make/issues/5). **Задача:** форма и сохранение новой сделки.

## Вход

- Из формы: `DealCreate` — клиент, пакет, срок, цена, результат, дата, комментарий.
- От egorfedorov-dev: справочники клиентов/пакетов и репозитории записи/чтения.
- Форматы: [общий контракт](contracts_common.md).

## Выход

| Запрос | Ответ |
| --- | --- |
| `GET /api/v1/products` | `{items: Product[], dataRevision}` |
| `GET /api/v1/clients?search=&offset=0&limit=50` | `Page<Client> & {dataRevision}` |
| `POST /api/v1/clients`, тело `{displayName}` | `201`, `{client: Client, dataRevision}` |
| `POST /api/v1/deals`, тело `DealCreate` | `201`, `{deal: Deal, dataRevision}` |
| `GET /api/v1/deals?{DealQuery}` | `Page<Deal> & {dataRevision}` |

Передать alekstur готовую форму и операции Provider; новая сделка становится доступна аналитике.

## Важно

- Цена — положительное целое число копеек; клиент/пакет существуют; результат — `purchase` или `refusal`; дата не в будущем.
- POST сделки принимает `Idempotency-Key`: повтор с тем же телом возвращает прежний ответ, с другим телом — 409.
- Фильтры списка объединяются через AND; порядок: дата DESC, время создания DESC, id ASC. Ошибка сохраняет заполненную форму; успех обновляет данные Provider.
