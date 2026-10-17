# Технические контракты по GitHub Issues

Проект: «Методика ценообразования», `Vladimir3339/metod_price_make`.
Срез требований: 17 октября 2026 года. Целевая ветка: **`web_prog`** (имя уточнено по репозиторию).
Статус: проект контрактов для реализации и согласования командой; документ не означает, что API, БД или методика уже реализованы.

## 1. Источники и границы

Изучены все 6 открытых Issues, их описания и обсуждения, а также закрытый #6. В `web_prog` сейчас только README и три Markdown-документа; исходников приложения нет. Базовый коммит этой ветки: `4a70fa614d3a328a54ebb134bee0f18a24f428f4`. На момент изучения она отстаёт от `main` на 4 коммита.

Источники требований:

- [requirements.md из main](https://github.com/Vladimir3339/metod_price_make/blob/d80836c8b5cb96ee939293e8e794747aae5af694/documents/requirements.md): ФТ-1–ФТ-8, экран 1280×720, Chrome/Яндекс Браузер, HTTPS, ориентир 100 rps.
- [AS IS / TO BE](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/asis_tobe.md), [гипотезы](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/table_ideas.md), [стейкхолдеры](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/map_stakeholders.md).
- `documents/adl/adr1.md` в main содержит только заголовок «Первое ADR» и не задаёт архитектуру.
- [Актуальная архитектура ВИШенок](https://github.com/egorfedorov-dev/vishenki_project/blob/main/docs/ARCHITECTURE.md), проверенный blob `023bc75ff5a0a35ac4a0982cdf6e981d9b16bddb`: React + TypeScript + Vite, HashRouter, DemoProvider с данными в памяти; FastAPI + PostgreSQL — следующий этап.

В main также обнаружены `152. Методика ценообразования.docx`, `Komanda_2_1.pptx`, `Tekhnicheskaya_skhema_analiza.pptx`. Их содержимое в рамках этой подготовки не извлекалось. Нельзя считать описанные ниже формулы извлечёнными из материалов заказчика: это явно обозначенный вариант для демо. Разбор первичных материалов входит в #1.

## 2. Пять исполнителей и точки передачи

| Исполнитель по GitHub | Issues | Что отдаёт остальным | Что получает |
| --- | --- | --- | --- |
| `alekstur` | [#2](https://github.com/Vladimir3339/metod_price_make/issues/2) | Главная страница, Shell/навигация, PricingProvider, интеграция экранов | DTO и адаптеры #5/#7, сегменты #3 |
| `mkirillr` | [#5](https://github.com/Vladimir3339/metod_price_make/issues/5) | Форма сделки, модуль записи клиентов/сделок, ошибки валидации | Модель и репозитории #4, справочник продуктов из #1 |
| `egorfedorov-dev` | [#4](https://github.com/Vladimir3339/metod_price_make/issues/4) | Схема PostgreSQL, миграции, репозитории, ревизии и хранение расчётов | Общие DTO, состав входных данных #1, требования расчётов #3/#7 |
| `XopError` | [#1](https://github.com/Vladimir3339/metod_price_make/issues/1), [#3](https://github.com/Vladimir3339/metod_price_make/issues/3) | Реестр материалов, словарь/методика, чистая функция сегментации | Снимок сделок #4/#5 и ценовые интервалы #7 |
| `yrikk455-hash` | [#7](https://github.com/Vladimir3339/metod_price_make/issues/7) | Метрики, диапазоны, сравнения, данные и компоненты графиков | Валидные сделки #4/#5, методика #1, сегменты #3 |

[#6](https://github.com/Vladimir3339/metod_price_make/issues/6) закрыт как дубликат #3. Отдельный алгоритм, API или исполнитель для него не создаются.

Исполнители указаны по текущим assignees. Внутреннее распределение работ на API в таблице — предложение этого документа: Issues не назначают отдельного шестого backend-разработчика.

## 3. Архитектура и переход от демо к серверу

```text
frontend/ — React + TypeScript + Vite
  main.tsx → HashRouter → Shell → страницы
                           ↓
                    PricingProvider
                           ↓
                    PricingGateway
                      /         \
          DemoPricingGateway   HttpPricingGateway
          память + фикстуры         ↓ /api/v1
                               backend/ FastAPI
                             services → repositories
                                      ↓
                                  PostgreSQL
documents/ — требования, методика, контракты
```

Сначала реализуется демо. Его данные синтетические, изменения живут в памяти и сбрасываются при перезагрузке. Это явно написано в интерфейсе. Страницы не читают фикстуры напрямую и не вызывают `fetch`: они используют Provider. В рабочей версии меняется Gateway; публичные DTO и сценарии страниц сохраняются. FastAPI, а не браузер, валидирует данные, рассчитывает показатели и проверяет права. В демо тот же алгоритм работает локально через адаптер.

Предлагаемые файлы реализации (пока не создаются данным документом):

| Путь | Ответственный |
| --- | --- |
| `frontend/src/contracts/pricing.ts` | #2 собирает общие типы; изменения согласуются с #3/#4/#5/#7 |
| `frontend/src/providers/PricingProvider.tsx`, `frontend/src/gateways/*` | #2, HTTP-операции записи согласует #5 |
| `frontend/src/pages/DashboardPage.tsx`, `frontend/src/ui/*` | #2 |
| `frontend/src/features/deals/*` | #5 |
| `frontend/src/features/analytics/*`, `frontend/src/domain/analyzePrices.ts` | #7 |
| `frontend/src/domain/segmentClients.ts` | #3 |
| `backend/app/schemas/*`, `backend/app/api/v1/*`, `backend/app/services/*` | #5 — запись; #7 — чтение/аналитика; #3 — сегментация |
| `backend/app/repositories/*`, `backend/migrations/*` | #4 |

Python- и TypeScript-реализации методики проверяются на одних JSON-фикстурах. FastAPI публикует OpenAPI; его схемы должны совпадать с DTO, после появления сервера клиентские типы желательно генерировать из OpenAPI.

## 4. Общий контракт данных v1

### 4.1. Единицы и обязательные правила

- API: `/api/v1`, JSON UTF-8, поля `camelCase`; БД — `snake_case`, преобразование выполняет backend.
- `Id` — непрозрачная строка. Сервер создаёт UUID и возвращает строкой; демо использует стабильные UUID в фикстурах. Связи строятся по ID, не по имени.
- MVP работает в RUB. `priceMinor` — целое число копеек, `1..1000000000000`; 15000 рублей передаются как `1500000`. БД использует BIGINT, расчёты — целые/Decimal. В JSON нет NaN/Infinity.
- Цена означает полную предложенную цену одного пакета услуг, а не ежемесячный лизинговый платёж. Это техническое допущение MVP, которое #1 должен проверить у заказчика. До подтверждения нельзя загружать реальные данные с иной семантикой.
- Сопоставимая выборка задаётся `productKey + termMonths + currency`: разные пакеты, сроки и валюты не смешиваются. `termMonths` — срок пакета услуг, целое `1..120`. Справочник `productKey` первоначально задаётся фикстурами, затем согласуется в #1.
- `occurredOn` — дата предложения/результата в ISO `YYYY-MM-DD`, реальная календарная дата; будущее относительно бизнес-даты Europe/Moscow отклоняется. `createdAt`/`computedAt` — RFC 3339 UTC. Один Deal — одно завершённое предложение с результатом `purchase` или `refusal`.
- Доли — числа `0..1`, а не проценты: `0.4` отображается как 40%. Нет наблюдений — доля `null`, счётчик `0`; средняя цена `null`. Округление средних до копейки — half-up; доли/score в ответе до 6 знаков, классификация по неокруглённому значению.
- `displayName` клиента — псевдоним, до 120 символов; `comment` — до 1000 символов, необязателен. Контактные и паспортные данные для MVP не требуются.

### 4.2. DTO

```ts
type Id = string;
type Outcome = 'purchase' | 'refusal';
type SegmentCode = 'low' | 'medium' | 'high' | 'insufficient_data';
type SegmentReason = 'too_few_deals' | 'single_price'
  | 'too_few_extreme_bin_deals' | 'non_monotonic';
type Client = { id: Id; displayName: string };
type Product = { key: string; name: string };
type Scope = {
  productKey: string;
  termMonths: number;
  currency: 'RUB';
  dateFrom?: string; // inclusive
  dateTo?: string;   // inclusive; dateFrom <= dateTo
};
type DealCreate = {
  clientId: Id;
  productKey: string;
  termMonths: number;
  currency: 'RUB';
  priceMinor: number;
  outcome: Outcome;
  occurredOn: string;
  comment?: string;
};
type Deal = DealCreate & { id: Id; createdAt: string };
type DealQuery = Scope & {
  search?: string; // подстрока displayName, без учёта регистра, trim
  outcome?: Outcome;
  segmentCode?: SegmentCode;
  priceFromMinor?: number; // inclusive
  priceToMinor?: number;   // inclusive
  offset?: number;        // default 0, integer >= 0
  limit?: number;         // default 50, integer 1..100
};
type Page<T> = { items: T[]; total: number; offset: number; limit: number };
type Metrics = {
  clientsCount: number; // distinct clientId в выбранных сделках
  dealsCount: number;
  purchasesCount: number;
  refusalsCount: number;
  purchaseRate: number | null;
  refusalRate: number | null;
  averagePriceMinor: number | null; // все предложения, оба результата
};
type PriceBin = Metrics & {
  index: 0 | 1 | 2;
  fromMinor: number;
  toMinor: number;
  upperInclusive: boolean;
};
type ClientSegment = {
  clientId: Id;
  code: SegmentCode;
  score: number | null;
  reason: SegmentReason | null;
  dealsCount: number;
};
type SegmentSummary = Metrics & { code: SegmentCode };
type ComparisonRow = SegmentSummary & { rank: number | null };
type Analysis = {
  id: Id;
  dataRevision: number;
  methodVersion: 'demo-v1';
  scope: Scope;
  computedAt: string;
  sourceDealIds: Id[];
  parameters: {
    binCount: 3;
    minClientDeals: 6;
    minExtremeBinDeals: 2;
    mediumScoreFrom: 0.1;
    highScoreFrom: 0.3;
  };
  summary: Metrics;
  priceBins: PriceBin[];
  segments: ClientSegment[];
  segmentSummary: SegmentSummary[];
  refusalIncreaseFromMinor: number | null;
  warnings: string[]; // стабильные коды, UI переводит в текст
};
type ApiError = {
  error: {
    code: string;
    message: string;
    fields: { path: string; code: string; message: string }[];
    requestId: string;
  };
};
```

`clientName` не дублируется в Deal: отображение берётся из справочника Client по `clientId`. Удаление клиентов/сделок, редактирование, массовый импорт и оптимизация рекомендованной цены не требуются текущими Issues; их добавление требует отдельного контракта.

### 4.3. API и интерфейс адаптера

Все GET ниже возвращают `200`. Объектные ответы чтения содержат `dataRevision`; ревизия — целое безопасного диапазона JS, стартует с 0 и увеличивается при записи исходных данных. Обязательные параметры Scope передаются query string.

| Метод/путь | Вход | Выход | Владелец |
| --- | --- | --- | --- |
| `GET /products` | — | `{items: Product[], dataRevision}` | #4, роутер #5 |
| `GET /clients` | `search?, offset?, limit?` | `Page<Client> & {dataRevision}` | #4, роутер #5 |
| `POST /clients` | `{displayName}` | `201`, `{client: Client, dataRevision}` | #5/#4 |
| `GET /deals` | `DealQuery` | `Page<Deal> & {dataRevision}` | #5/#4 |
| `POST /deals` | `DealCreate`, заголовок `Idempotency-Key` | `201`, `{deal: Deal, dataRevision}` | #5/#4 |
| `GET /analytics` | `Scope` | `Analysis` | #7 + #3 |
| `GET /dashboard` | `Scope` | `{analysis: Analysis, dataRevision}` | #7; UI #2 |
| `GET /segments` | `Scope`, `offset?, limit?` | `Page<ClientSegment> & {analysisId: Id, dataRevision}` | #3; роутер #7 |
| `GET /comparisons` | `Scope`, повторяемый `segmentCode`, `sortBy`, `direction` | `{items: ComparisonRow[], analysisId: Id, dataRevision}` | #7 |

Пути в таблице дополняются `/api/v1`. Сегменты в сравнении — 2–4 уникальных значения; default все четыре. `sortBy` — `purchaseRate`, `averagePriceMinor`, `dealsCount`; default `purchaseRate`. `direction` — `asc`/`desc`, default `desc`. Null всегда последний; при равенстве порядок `low, medium, high, insufficient_data`. Rank — плотный ранг по выбранной метрике, null для null-метрики.

```ts
interface PricingGateway {
  listProducts(): Promise<{items: Product[]; dataRevision: number}>;
  listClients(query: {search?: string; offset?: number; limit?: number}):
    Promise<Page<Client> & {dataRevision: number}>;
  createClient(input: {displayName: string}):
    Promise<{client: Client; dataRevision: number}>;
  listDeals(query: DealQuery): Promise<Page<Deal> & {dataRevision: number}>;
  createDeal(input: DealCreate, idempotencyKey: string):
    Promise<{deal: Deal; dataRevision: number}>;
  getAnalytics(scope: Scope): Promise<Analysis>;
  getDashboard(scope: Scope): Promise<{analysis: Analysis; dataRevision: number}>;
  listSegments(scope: Scope, page: {offset?: number; limit?: number}):
    Promise<Page<ClientSegment> & {analysisId: Id; dataRevision: number}>;
  compareSegments(scope: Scope, options: {
    segmentCodes: SegmentCode[];
    sortBy: 'purchaseRate' | 'averagePriceMinor' | 'dealsCount';
    direction: 'asc' | 'desc';
  }): Promise<{items: ComparisonRow[]; analysisId: Id; dataRevision: number}>;
}
```

DemoGateway отклоняет Promise объектом `ApiError`, HTTP Gateway преобразует такой же JSON в ту же ошибку. UI имеет состояния `idle/loading/success/error`, хранит фильтры и не подменяет ошибку нулевыми метриками. Provider предоставляет Gateway-операции, текущий Scope, данные/статус/ошибку для каждого ресурса и `refresh(): Promise<void>`. `refresh` заново читает активные ресурсы. При смене Scope старые ответы игнорируются по идентификатору запроса; после записи Provider обновляет сделки, dashboard, аналитику и сегменты. Разные ревизии нельзя незаметно объединять в один экран.

## 5. Контракт #1 — Проанализировать материалы заказчика

**Исполнитель:** `XopError`. **Потребители:** все четверо остальных участников. **Основание:** #1 просит разложить материалы в `documents` для уточнения решения.

**Вход:** три первичных файла из main, действующие требования, AS IS / TO BE, гипотезы и ответы заказчика. Реальные персональные данные в демо не переносятся.

**Выходные артефакты:**

1. `documents/materials/README.md`: реестр с названием, исходным путём/версией, датой разбора и ссылкой на выводы. Сами исходные файлы сохраняются без перезаписи; их перенос из main в web_prog — отдельная согласованная операция, этим документом он не выполняется.
2. `documents/domain_dictionary.md`: что такое клиент, завершённое предложение, покупка/отказ, пакет, цена и срок; единицы и правила допустимых данных.
3. `documents/pricing_methodology.md`: для каждой метрики — формула, знаменатель, минимальная выборка, пустые случаи, правила сегментов, границы применимости, версия и ссылка на страницу/слайд источника либо пометка «предложение команды».
4. `documents/open_questions.md`: вопрос, источник, ответственный, статус `open/confirmed/rejected`, влияние на DTO/расчёты.

**Вопросы до работы с реальными данными:** цена пакета или платёж/ставка; состав и срок пакета; налоги/скидки; определение завершённой сделки и нескольких предложений одному клиенту; доступны ли истории разных цен одному клиенту; разбиение по продуктам; утверждение формул/порогов и минимальной выборки; правила исправления данных; границы доступа; формат пилота. Фраза НФТ «(1–3) в мс» неоднозначна: нельзя объявлять её подтверждённым SLA без уточнения.

**Приёмка:** все первичные материалы перечислены; каждый вывод имеет источник или пометку гипотезы; перечисленные вопросы имеют статус; DTO сопоставлены с источниками; спорные формулы не представлены как утверждённая методика. Для демо другие Issues могут идти параллельно по `demo-v1` ниже. Для производственного использования утверждённая версия #1 обязательна.

## 6. Контракт #2 — Реализовать главную страницу

**Исполнитель:** `alekstur`. **Зависимости:** интерфейс Gateway; ответы #7/#3; данные #4/#5. **Требования:** ФТ-6, ФТ-7 и явный состав главной из #2.

**Вход:** `getDashboard(scope)` и справочник продуктов; для таблицы — `listDeals(query)`, для карточек клиентов — `listClients`. **Выход:** `DashboardPage`, Shell и PricingProvider, доступные другим страницам.

**Интерфейс:** `#/` — главная; `#/deals` — сделки/добавление (#5); `#/analytics` — диапазоны, сравнения, графики (#7); `#/segments` — сегменты (#3). Scope задаётся явно (продукт, срок, RUB, период); начальный продукт/срок берётся из демо-конфига, без молчаливого смешивания всех пакетов.

Карточки: число клиентов, число сделок, средняя предложенная цена, покупки, отказы, доли покупок/отказов. Клиенты — уникальные клиенты со сделками в Scope; подпись поясняет это, число всех записей справочника с этим показателем не смешивается. Блок результатов: ценовые диапазоны, распределение сегментов, предупреждение о недостатке данных и переход к анализу. Все значения берутся из одного `analysis`; бизнес-формулы в JSX не дублируются.

**Приёмка:** навигация работает через HashRouter после перезагрузки; экран 1280×720 пригоден к работе в Chrome/Яндекс Браузере; нулевые счётчики и «Нет данных» различимы; рубли форматируются из копеек; `0.4` показано как 40%; ошибки имеют повтор запроса. После создания сделки карточки/графики обновляются без перезагрузки страницы. Запоздавший ответ старого Scope не заменяет новый. В демо показана пометка о синтетических данных и сбросе при перезагрузке.

## 7. Контракт #3 — Сегментация клиентов

**Исполнитель:** `XopError`. **Зависимости:** #1 задаёт методику, #7 — интервалы, #4 — снимок/хранение. **Требования:** ФТ-2, ФТ-4.

**Внутренняя граница:** `segmentClients(deals, priceBins, parameters) -> ClientSegment[]`. Функция чистая, не читает БД и не обращается к React. Вход — валидные сделки одного Scope, оба результата; один `clientId` встречается в выходе ровно один раз. Клиент без сделок в Scope в расчёт не включается.

**Предложенный алгоритм `demo-v1`, не утверждённая методика заказчика:**

1. Использовать три общих интервала из #7, а не строить собственные интервалы для каждого клиента.
2. Если у клиента меньше 6 сделок — `insufficient_data / too_few_deals`. Иначе при одной цене во всей выборке — `insufficient_data / single_price`.
3. В нижнем и верхнем интервалах нужно хотя бы по 2 сделки этого клиента. Иначе `insufficient_data / too_few_extreme_bin_deals`.
4. `pLow = purchasesLow / dealsLow`, `pHigh = purchasesHigh / dealsHigh`, `score = pLow - pHigh`.
5. При score < 0: `insufficient_data / non_monotonic`, score в результате null. Иначе score < 0.1 — `low`; 0.1 <= score < 0.3 — `medium`; score >= 0.3 — `high`. У определённого сегмента reason null. У любого insufficient_data score null.

Порядок проверок выше задаёт единственную причину, если нарушено несколько условий. Это наблюдаемое различие долей, а не оценка причинного эффекта цены и не эластичность спроса. `insufficient_data` — техническая категория, не четвёртый уровень чувствительности.

**Выход наружу:** `Analysis.segments`, `segmentSummary`, `GET /segments`. Сегмент привязан к `analysisId + clientId`, а не навсегда записан в клиенте. Один клиент может иметь разные сегменты для разных пакетов/сроков/периодов. Пагинация сегментов — `clientId ASC`; повторов нет. Агрегаты сегментов включают все сделки клиентов данного сегмента в Scope.

**Приёмка:** score 0.05/0.1/0.3 даёт low/medium/high при достаточной выборке; проверены все четыре причины insufficient_data; повторный запуск на том же снимке даёт те же результаты; клиент не дублируется; после новой сделки сегмент пересчитывается. #6 покрывается этим же контрактом как закрытый дубликат.

## 8. Контракт #4 — Реализовать структуру хранения данных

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

## 9. Контракт #5 — Реализовать добавление новых сделок

**Исполнитель:** `mkirillr`. **Вход:** `DealCreate`, справочники клиентов/продуктов. **Выход:** форма, POST/GET-модуль, сохранённый Deal и новая ревизия. **Требования:** ФТ-1, ФТ-8.

Форма выбирает существующего клиента или создаёт псевдоним через POST /clients; продукт, срок, цену в рублях, результат и дату заполняют явно. `purchase`/`refusal` отображаются как «Покупка»/«Отказ». Дополнительные параметры v1 — срок и необязательный комментарий; произвольный невалидируемый JSON не принимается.

Пример запроса и ответа (сумма 15000 рублей):

```http
POST /api/v1/deals
Content-Type: application/json
Idempotency-Key: 88606498-8828-4df2-aec0-3ad8ad275593
```

```json
{
  "clientId": "71000000-0000-4000-8000-000000000012",
  "productKey": "service-package-a",
  "termMonths": 12,
  "currency": "RUB",
  "priceMinor": 1500000,
  "outcome": "purchase",
  "occurredOn": "2026-10-17"
}
```

```json
{
  "deal": {
    "id": "72000000-0000-4000-8000-000000000001",
    "clientId": "71000000-0000-4000-8000-000000000012",
    "productKey": "service-package-a",
    "termMonths": 12,
    "currency": "RUB",
    "priceMinor": 1500000,
    "outcome": "purchase",
    "occurredOn": "2026-10-17",
    "createdAt": "2026-10-17T09:00:00Z"
  },
  "dataRevision": 1
}
```

Сервер не принимает id/createdAt от клиента, неизвестные поля отклоняются (Pydantic extra=forbid). Все строки trim, пустое displayName недопустимо. priceMinor — строго integer, включая запрет bool; не положительное/дробное/выходящее за пределы число отклоняется. Рубли преобразуются из десятичной строки в копейки без float-умножения; больше двух знаков после разделителя — ошибка формы. Повторные реальные предложения одинаковой цены допустимы: дедупликация выполняется по ключу запроса, не по сумме/дате.

`Idempotency-Key` обязателен, 1..128 ASCII-символов; UI генерирует UUID на одну отправку. После сетевого таймаута сохраняет ключ и повторяет тот же payload. Успешный повтор возвращает тот же 201 и тело с исходной ревизией, новой записи нет. Тот же ключ с другим нормализованным payload — 409 IDEMPOTENCY_CONFLICT. Сравнение payload включает все поля, отсутствующий comment нормализуется как пустой. После изменения формы используется новый ключ.

Ошибки: 422 VALIDATION_ERROR (включая неизвестный clientId/productKey, обязательные параметры и неизвестные query-поля); 409 IDEMPOTENCY_CONFLICT; 500 INTERNAL_ERROR без SQL/stack trace. Поле fields.path — имя DTO, для общей ошибки пустая строка. В будущем защищённый API добавляет 401 UNAUTHENTICATED и 403 FORBIDDEN в той же оболочке; реальные данные до реализации серверных прав не используются. Транспортный сбой HTTP Gateway выдаёт NETWORK_ERROR, позволяющий повторить запрос.

GET /deals объединяет фильтры через AND; priceFrom <= priceTo, границы включены; reset снимает search/outcome/segment/price и пагинацию, сохраняя явно выбранный Scope. Сортировка фиксирована: occurredOn DESC, createdAt DESC, id ASC. Сегмент для фильтра определяется по полной выборке Scope до фильтрации таблицы — по текущему Analysis той же ревизии. Исход неизвестного клиента не участвует в расчётах, поскольку запись не проходит валидацию.

**Приёмка:** валидная сделка появляется в списке; два клика и повтор после таймаута дают одну запись; проверены ноль/отрицательная/дробная цена, неверная дата/срок/outcome/FK; при ошибке поля сохраняются; успех очищает форму и обновляет Provider. Покупка и отказ сохраняются одинаково. Ошибка записи не меняет ревизию и показатели.

## 10. Контракт #7 — Анализ зависимости покупок от цены

**Исполнитель:** `yrikk455-hash`. **Зависимости:** #1, #4/#5, чистая функция #3. **Выход:** расчёт Analysis, API аналитики/dashboard/сравнений и компоненты таблиц/графиков. **Требования:** ФТ-2, ФТ-3, ФТ-5, ФТ-7; три пункта Issue — диапазоны, сравнения групп, графики.

### 10.1. Порядок расчёта `demo-v1`

1. Получить полный согласованный снимок по Scope, без пагинации и фильтра по outcome. Ошибка в исходной записи — CALCULATION_INPUT_INVALID, результат не публикуется; некорректные строки импорта должны заранее попасть в отчёт ошибок, а не в deals.
2. Для N сделок: покупки P, отказы R; N=P+R; purchaseRate=P/N, refusalRate=R/N; средняя — сумма priceMinor / N. clientsCount — distinct clientId. Если N=0: счётчики 0, доли/средняя null, bins/segments пустые, предупреждение NO_DATA.
3. Для min=A и max=B, A<B: две границы C1=A+(B-A)/3, C2=A+2(B-A)/3. Интервалы [A,C1), [C1,C2), [C2,B]. C1/C2 могут быть дробными копейками и используются только как границы, не как денежные платежи. Распределение выполняется точным сравнением `3*(price-A)` с `(B-A)` и `2*(B-A)`, до округления/JSON-сериализации. График использует возвращённые границы и upperInclusive; легенда округляет лишь подпись и не меняет membership. Для A=B возвращается один bin index=0 с from=to=A и upperInclusive=true, предупреждение SINGLE_PRICE.
4. Для каждого bin вычислить Metrics. Пустой bin имеет 0 счётчиков и null доли/среднюю. Это частоты наблюдений, не доказанная вероятность будущей покупки.
5. `refusalIncreaseFromMinor` — нижняя граница первого по возрастанию цены bin, где есть минимум 2 сделки в нём и предыдущем bin и refusalRate строго выше предыдущего. Иначе null и предупреждение NO_SUPPORTED_REFUSAL_INCREASE (кроме пустой выборки). Это сигнал роста отказов, не оптимальная цена и не причинный порог.
6. Передать тот же снимок/интервалы в #3; собрать segmentSummary в фиксированном порядке low/medium/high/insufficient_data. При пустом Scope segmentSummary содержит четыре нулевые строки с null долями/средней.
7. Сохранить Analysis, sourceDealIds (сортировка id ASC), параметры, версию и сегменты одной транзакцией. Ключ кэша: канонический Scope (отсутствующие даты нормализованы как null), dataRevision, methodVersion. Версия включает зафиксированные параметры; любое изменение формулы/порогов получает новую версию.

Фильтры таблицы `outcome`, `priceFromMinor`, `priceToMinor`, `search` не меняют аналитические знаменатели; интерфейс показывает «Анализ по выбранному пакету, сроку и периоду; фильтры таблицы к нему не применяются». Аналитические endpoints не принимают эти фильтры и возвращают 422 при их передаче. Так выбор «только покупки» не превращает конверсию в 100%. Сегменты рассчитываются до отбора групп для сравнения, циклического пересчёта по выбранному сегменту нет.

### 10.2. Обновление и графики

GET /analytics и GET /dashboard находят расчёт текущей ревизии или синхронно строят его по снимку. Ответ всегда указывает фактически прочитанную ревизию; изменение, завершившееся после начала снимка, может попасть только в следующий запрос. После локальной записи Provider перечитывает данные. Изменения других пользователей становятся видны по refresh и при повторном открытии страницы. Отдельные фоновые очереди/WebSocket в MVP не требуются.

GET /dashboard возвращает тот же Analysis, а его внешняя dataRevision равна analysis.dataRevision. GET /segments и GET /comparisons ссылаются на тот же снимок через analysisId. Текстовый вывод, таблица и графики должны согласовываться для одинакового Scope/revision.

Графики: X — диапазон предложенной цены в рублях; Y — доля покупок/отказов в %. Tooltip показывает N/P/R, границы и доли. Для null точка отсутствует с подписью «Нет наблюдений», нулевая конверсия остаётся 0%. Дополнительно таблица сравнения сегментов с сортировкой. Все покупки/отказы выбранного клиента относятся к его сегменту данного Analysis; доли групп не усредняются без весов.

### 10.3. Приёмка и общие контрольные примеры

| Сценарий | Ожидаемый результат |
| --- | --- |
| Пустая выборка | N/P/R/clients=0, доли и средняя null, bins/segments=[], четыре нулевые segmentSummary |
| Один клиент: 10000 purchase, 10000 refusal, 20000 purchase, 20000 refusal (копейки) | N=4, P=2, R=2, purchaseRate=0.5, averagePriceMinor=15000; insufficient_data/too_few_deals |
| A=10000, B=40000 | bins [10000,20000), [20000,30000), [30000,40000]; цена 20000 идёт во второй, 30000/40000 — в третий |
| Один клиент: две покупки по 10000, две покупки по 20000, два отказа по 40000 | N=6, P=4, R=2, purchaseRate=0.666667, средняя=23333; score=1, high; сигнал роста отказов от 30000 |
| Все предложения по одной цене | Один bin, SINGLE_PRICE; при >=6 сделках у клиента insufficient_data/single_price |
| Нет покупок при N>0 | purchaseRate=0, refusalRate=1; нет деления на ноль |
| Новый Deal после расчёта | новая revision и новый analysisId; прежний расчёт остаётся доступен репозиторию для воспроизведения |
| Одни данные в DemoGateway и FastAPI | одинаковые счётчики/ID источников/сегменты/границы; доли после округления совпадают |

Также проверяются непересечение/полное покрытие bins, сумма P+R=N, сумма dealsCount по bins и segmentSummary равна N, сумма клиентов по сегментам равна distinct clients, фильтры AND и сортировка сравнений с null/равенствами. Расчёт нельзя выполнять по первой странице GET /deals.

## 11. Порядок интеграции и критерий готовности

1. Все пять участников принимают DTO, единицы и предложенные допущения `demo-v1`. #1 параллельно разбирает материалы; разногласия фиксируются явно.
2. #2 заводит типы/Gateway/Provider; #4 отдаёт фикстуры и контракт репозиториев; #5 реализует создание; #7/#3 — чистые расчёты. В фикстурах обязательно есть покупки, отказы, пустая выборка, один уровень цены и недостаточная история клиента.
3. Сквозной демо-сценарий: выбрать Scope → увидеть показатели → добавить Deal → увидеть новую запись/ревизию → обновлённые графики и сегменты → сбросить фильтры таблицы. Все участники проверяют общие примеры.
4. Серверный этап: миграции PostgreSQL, FastAPI/Pydantic, OpenAPI, HttpGateway; контрактные примеры повторяются на реальной БД. Разрешения и механизм входа согласуются до загрузки данных заказчика. Статическое демо авторизацией не считается.
5. При появлении исходников: `npm run build` из frontend, проверки расчётов/DTO на общих фикстурах, backend-проверки транзакций/валидации/идемпотентности. В текущем репозитории приложения и этих команд пока нет; подготовка документа не означает прохождение будущих проверок реализации.

Для НФТ фиксируются результаты проверки 1280×720 в Chrome/Яндекс Браузере, HTTPS на серверном стенде и отдельного теста 100 rps для критических endpoints. Список endpoints, объём данных, длительность, допустимый p95 и доля ошибок согласуются в #1; цифра 100 rps сама по себе не подтверждает работоспособность и не обещает задержку 1–3 мс.

Изменение полей, единиц, формулы или смысла сегмента требует обновить этот документ, DTO/OpenAPI и общие фикстуры в одном изменении; несовместимое API получает новую версию. Ссылки на Issues сохраняют трассируемость требований. Этот коммит добавляет документацию контрактов и не закрывает Issues реализации.
