# yrikk455-hash — аналитика цены

**Issue:** [#7](https://github.com/Vladimir3339/metod_price_make/issues/7). **Задача:** ценовые диапазоны, сравнение групп и графики.

## Вход

- От egorfedorov-dev: `{deals: Deal[], revision}` — полный снимок по `Scope`.
- От XopError: методика и функция `segmentClients`.
- От интерфейса: `Scope`; для сравнений — сегменты, метрика сортировки и направление.

## Выход

| Запрос | Ответ |
| --- | --- |
| `GET /api/v1/analytics?{Scope}` | `Analysis` |
| `GET /api/v1/dashboard?{Scope}` | `{analysis: Analysis, dataRevision}` для alekstur |
| `GET /api/v1/segments?{Scope}&offset=0&limit=50` | `Page<ClientSegment> & {analysisId, dataRevision}` |
| `GET /api/v1/comparisons?{Scope}&segmentCode=low&segmentCode=high&sortBy=purchaseRate&direction=desc` | `{items: ComparisonRow[], analysisId, dataRevision}` |

Также передать XopError общие интервалы цен, хранилищу — Analysis с источниками, интерфейсу — таблицы/графики. [Общие типы](contracts_common.md).

## Правила demo-v1

- N = покупки + отказы; доли = количество / N; средняя цена = сумма всех предложенных цен / N; клиенты = distinct clientId.
- При N=0: счётчики 0, доли/средняя null, интервалы/клиенты пустые; сводка содержит четыре нулевых сегмента.
- Для A=min, B=max: три интервала `[A,C1)`, `[C1,C2)`, `[C2,B]`, где C1=A+(B−A)/3, C2=A+2(B−A)/3. При A=B — один интервал. Границы не округлять до распределения сделок.
- Сигнал роста отказов — начало первого интервала, где доля отказов выше предыдущего и в обоих есть минимум по 2 сделки; иначе null. Это наблюдение, а не оптимальная цена.
- Сегменты получить через XopError, затем сравнить группы. `sortBy`: purchaseRate/averagePriceMinor/dealsCount; direction: asc/desc; default purchaseRate desc. Null последние, равенства — low/medium/high/insufficient_data; rank плотный, для null-метрики null.
- Сохранять версию, параметры, ревизию и sourceDealIds. После записи сделки строить расчёт новой ревизии. Фильтр исхода таблицы не применяется к аналитике.

**Готово, когда:** покупки + отказы = N; интервалы не пересекаются и покрывают все сделки; сумма сделок по сегментам = N; пустая выборка не даёт NaN; демо и backend дают одинаковый результат. Формулы demo-v1 требуют согласования в #1.
