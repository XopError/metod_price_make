# Общие технические контракты

Проект: `Vladimir3339/metod_price_make`. Ветка: **`web_prog`**. Версия: 17 октября 2026 года.

Этот файл задаёт единые архитектуру, DTO, API, единицы измерения и порядок интеграции для пяти персональных контрактов. Публичные типы определяются здесь один раз; персональные документы ссылаются на них. Формулы `demo-v1` остаются предложением для демо и требуют проверки в Issue #1.

Персональные контракты: [alekstur](contract_alekstur.md), [mkirillr](contract_mkirillr.md), [egorfedorov-dev](contract_egorfedorov-dev.md), [XopError](contract_XopError.md), [yrikk455-hash](contract_yrikk455-hash.md). [Оглавление](technical_contracts.md).

## 1. Источники и границы

Изучены все 6 открытых Issues, их описания и обсуждения, а также закрытый #6. До добавления контрактов в `web_prog` находились только README и три Markdown-документа; исходников приложения на момент изучения нет. Базовый коммит ветки до добавления контрактов: `4a70fa614d3a328a54ebb134bee0f18a24f428f4`. На исходном срезе ветка отставала от `main` на 4 коммита.

Источники требований:

- [requirements.md из main](https://github.com/Vladimir3339/metod_price_make/blob/d80836c8b5cb96ee939293e8e794747aae5af694/documents/requirements.md): ФТ-1–ФТ-8, экран 1280×720, Chrome/Яндекс Браузер, HTTPS, ориентир 100 rps.
- [AS IS / TO BE](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/asis_tobe.md), [гипотезы](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/table_ideas.md), [стейкхолдеры](https://github.com/Vladimir3339/metod_price_make/blob/web_prog/documents/map_stakeholders.md).
- `documents/adl/adr1.md` в main содержит только заголовок «Первое ADR» и не задаёт архитектуру.
- [Актуальная архитектура ВИШенок](https://github.com/egorfedorov-dev/vishenki_project/blob/main/docs/ARCHITECTURE.md), проверенный blob `023bc75ff5a0a35ac4a0982cdf6e981d9b16bddb`: React + TypeScript + Vite, HashRouter, DemoProvider с данными в памяти; FastAPI + PostgreSQL — следующий этап.

В main также обнаружены `152. Методика ценообразования.docx`, `Komanda_2_1.pptx`, `Tekhnicheskaya_skhema_analiza.pptx`. Их содержимое в рамках этой подготовки не извлекалось. Нельзя считать описанные в персональных контрактах формулы извлечёнными из материалов заказчика: это явно обозначенный вариант для демо. Разбор первичных материалов входит в #1.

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

## 5. Порядок интеграции и критерий готовности

1. Все пять участников принимают DTO, единицы и предложенные допущения `demo-v1`. #1 параллельно разбирает материалы; разногласия фиксируются явно.
2. #2 заводит типы/Gateway/Provider; #4 отдаёт фикстуры и контракт репозиториев; #5 реализует создание; #7/#3 — чистые расчёты. В фикстурах обязательно есть покупки, отказы, пустая выборка, один уровень цены и недостаточная история клиента.
3. Сквозной демо-сценарий: выбрать Scope → увидеть показатели → добавить Deal → увидеть новую запись/ревизию → обновлённые графики и сегменты → сбросить фильтры таблицы. Все участники проверяют общие примеры.
4. Серверный этап: миграции PostgreSQL, FastAPI/Pydantic, OpenAPI, HttpGateway; контрактные примеры повторяются на реальной БД. Разрешения и механизм входа согласуются до загрузки данных заказчика. Статическое демо авторизацией не считается.
5. При появлении исходников: `npm run build` из frontend, проверки расчётов/DTO на общих фикстурах, backend-проверки транзакций/валидации/идемпотентности. В текущем репозитории приложения и этих команд пока нет; подготовка документа не означает прохождение будущих проверок реализации.

Для НФТ фиксируются результаты проверки 1280×720 в Chrome/Яндекс Браузере, HTTPS на серверном стенде и отдельного теста 100 rps для критических endpoints. Список endpoints, объём данных, длительность, допустимый p95 и доля ошибок согласуются в #1; цифра 100 rps сама по себе не подтверждает работоспособность и не обещает задержку 1–3 мс.

Изменение полей, единиц, формулы или смысла сегмента требует обновить комплект контрактов, DTO/OpenAPI и общие фикстуры в одном изменении; несовместимое API получает новую версию. Ссылки на Issues сохраняют трассируемость требований. Этот коммит добавляет документацию контрактов и не закрывает Issues реализации.
