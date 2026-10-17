# Общие типы и правила

**Архитектура:** React + TypeScript + Vite → PricingProvider → DemoGateway (память); затем HttpGateway → FastAPI → PostgreSQL. Форматы Gateway совпадают с API ниже. Демо сбрасывается при перезагрузке.

## Данные

```ts
type Id = string; // UUID
type Outcome = 'purchase' | 'refusal';
type SegmentCode = 'low' | 'medium' | 'high' | 'insufficient_data';
type Client = { id: Id; displayName: string };
type Product = { key: string; name: string };
type Scope = { productKey: string; termMonths: number; currency: 'RUB'; dateFrom?: string; dateTo?: string };
type DealCreate = {
  clientId: Id; productKey: string; termMonths: number; currency: 'RUB';
  priceMinor: number; outcome: Outcome; occurredOn: string; comment?: string;
};
type Deal = DealCreate & { id: Id; createdAt: string };
type DealQuery = Scope & {
  search?: string; outcome?: Outcome; segmentCode?: SegmentCode;
  priceFromMinor?: number; priceToMinor?: number; offset?: number; limit?: number;
};
type Page<T> = { items: T[]; total: number; offset: number; limit: number };
type Metrics = {
  clientsCount: number; dealsCount: number; purchasesCount: number; refusalsCount: number;
  purchaseRate: number | null; refusalRate: number | null; averagePriceMinor: number | null;
};
type PriceBin = Metrics & { index: 0 | 1 | 2; fromMinor: number; toMinor: number; upperInclusive: boolean };
type ClientSegment = {
  clientId: Id; code: SegmentCode; score: number | null; dealsCount: number;
  reason: 'too_few_deals' | 'single_price' | 'too_few_extreme_bin_deals' | 'non_monotonic' | null;
};
type SegmentSummary = Metrics & { code: SegmentCode };
type ComparisonRow = SegmentSummary & { rank: number | null };
type Analysis = {
  id: Id; scope: Scope; dataRevision: number; methodVersion: 'demo-v1'; computedAt: string;
  sourceDealIds: Id[]; summary: Metrics; priceBins: PriceBin[];
  segments: ClientSegment[]; segmentSummary: SegmentSummary[];
  refusalIncreaseFromMinor: number | null; warnings: string[];
  parameters: { binCount: 3; minClientDeals: 6; minExtremeBinDeals: 2; mediumScoreFrom: 0.1; highScoreFrom: 0.3 };
};
type ApiError = { error: { code: string; message: string;
  fields: { path: string; code: string; message: string }[]; requestId: string } };
```

## Правила обмена

- API: `/api/v1`, JSON, camelCase; GET → 200, создание → 201. DemoGateway возвращает Promise с теми же объектами и ошибками.
- Цена — целые копейки `1..1000000000000`; 15000 рублей = 1500000. Срок — целое `1..120`; клиент/пакет существуют. Имя клиента — 1..120 символов после trim, комментарий — до 1000.
- Дата сделки — YYYY-MM-DD, время — UTC RFC 3339. Будущая дата относительно Europe/Moscow запрещена. Границы дат/цены включены, начало не больше конца.
- Анализировать вместе только один пакет + срок + RUB. Цена полного пакета — допущение демо, которое проверяет XopError в #1.
- Доли — 0..1; без наблюдений null. Средняя округляется half-up до копейки, доли/score — до 6 знаков; сегменты выбираются до округления. Пустые интервалы: счётчики 0, доли/средняя null. Клиент без сделок в Scope не сегментируется.
- Аналитика принимает Scope; фильтры search/outcome/segment/price относятся только к таблице сделок. Сегмент для фильтра таблицы берётся из полного анализа того же Scope и ревизии.
- Пагинация: offset=0, limit=50, максимум 100. Клиенты/сегменты сортируются по id клиента ASC; search — подстрока displayName без учёта регистра.
- Сравнение принимает 2–4 разных segmentCode, без параметра — все четыре. Анализ сначала рассчитывается по полному Scope, затем отбираются группы.
- Ошибки: 422 VALIDATION_ERROR, 409 IDEMPOTENCY_CONFLICT, 500 INTERNAL_ERROR; сеть → NETWORK_ERROR. Неизвестные поля отклоняются. POST сделки с тем же Idempotency-Key и телом возвращает исходный ответ без дубля.
- dataRevision увеличивается при записи. Provider обновляет сделки/показатели/сегменты после создания и по refresh; разные ревизии на экране не смешиваются. Старые расчёты сохраняются по Scope + revision + methodVersion.
- demo-v1 — предложение команды. Подтверждённые формулы и источники фиксирует XopError в #1; смена формул получает новую версию. До согласования методики/доступа используются синтетические данные.

[Персональные контракты](technical_contracts.md).
