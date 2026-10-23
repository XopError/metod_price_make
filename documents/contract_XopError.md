# XopError — материалы и сегментация

**Issues:** [#1](https://github.com/Vladimir3339/metod_price_make/issues/1), [#3](https://github.com/Vladimir3339/metod_price_make/issues/3). [#6](https://github.com/Vladimir3339/metod_price_make/issues/6) — закрытый дубликат #3.

## #1. Материалы заказчика

**Вход:** файлы заказчика из `documents` в main, `requirements.md`, AS IS / TO BE и ответы заказчика.

**Выход команде:** реестр материалов, словарь полей, формулы/правила сегментации и список нерешённых вопросов в `documents`. Для каждого правила — источник либо пометка «предложение команды».

**Уточнить:** что означает цена, какие пакеты/сроки сравнимы, что считается покупкой/отказом, какие данные и формулы доступны. До согласования использовать синтетические данные.

## #3. Сегментация

**Вход:** `Deal[]` одного `Scope`, общие `PriceBin[]` от egorfedorov-dev и параметры методики.

**Выход:** `segmentClients(deals, priceBins, parameters) -> ClientSegment[]`; один клиент — одна запись в расчёте. Передать функцию egorfedorov-dev, он сохраняет результат; yrikk455-hash проверяет интеграцию. `GET /api/v1/segments?{Scope}&offset=0&limit=50` возвращает `Page<ClientSegment> & {analysisId, dataRevision}` через аналитический модуль.

**Предложение demo-v1:**

- Меньше 6 сделок → `insufficient_data / too_few_deals`; иначе одна цена → `single_price`; иначе меньше 2 сделок в нижнем или верхнем интервале → `too_few_extreme_bin_deals`.
- `score = доля покупок в нижнем интервале − доля покупок в верхнем`. score < 0 → `insufficient_data / non_monotonic`.
- score < 0.1 → `low`; от 0.1 до 0.3 → `medium`; от 0.3 → `high`. Для insufficient_data score=null, для определённого сегмента reason=null.

**Готово, когда:** нет дублей, проверены границы 0.1/0.3 и недостаток данных; после новой сделки сегменты пересчитываются. Это демо-правило, не утверждённая методика заказчика. [Общие типы](contracts_common.md).
