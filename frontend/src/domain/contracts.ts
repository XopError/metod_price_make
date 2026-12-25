// Описываем допустимую структуру данных
export type Id = string;
// Описываем допустимую структуру данных
export type SegmentCode = 'low' | 'medium' | 'high' | 'insufficient_data';
// Описываем допустимую структуру данных
export type Client = {
  // Поле: идентификатор записи
  id: Id;
  // Поле: имя клиента
  displayName: string;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Product = {
  // Код пакета услуг, который связывает предложения с этим пакетом
  key: string;
  // Поле: название
  name: string;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Scope = {
  // Поле: код пакета
  productKey: string;
  // Поле: срок в месяцах
  termMonths: number;
  // Поле: валюта
  currency: 'RUB';
  // Поле: начальная дата периода
  dateFrom?: string;
  // Поле: конечная дата периода
  dateTo?: string;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type DealCreate = {
  // Поле: идентификатор клиента
  clientId: Id;
  // Поле: код пакета
  productKey: string;
  // Поле: срок в месяцах
  termMonths: number;
  // Поле: валюта
  currency: 'RUB';
  // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
  priceMinor: number;
  // Поле: покупка или отказ
  outcome: 'purchase' | 'refusal';
  // Поле: дата сделки
  occurredOn: string;
  // Поле: комментарий к сделке
  comment?: string;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Deal = DealCreate & {
  // Поле: идентификатор записи
  id: Id;
  // Поле: дата создания
  createdAt: string;
  // Поле: номер версии сделки
  version?: number;
  // Поле: дата изменения
  updatedAt?: string;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type DealSort = 'occurredOn' | 'createdAt' | 'priceMinor' | 'client' | 'outcome';
// Описываем допустимую структуру данных
export type DealQuery = Scope & {
  // Поле: поиск по имени клиента
  search?: string;
  // Поле: покупка или отказ
  outcome?: Deal['outcome'];
  // Поле: фильтр по сегменту
  segmentCode?: SegmentCode;
  // Поле: минимальная цена в копейках
  priceFromMinor?: number;
  // Поле: максимальная цена в копейках
  priceToMinor?: number;
  // Поле: число пропускаемых записей
  offset?: number;
  // Поле: размер страницы
  limit?: number;
  // Поле: поле сортировки
  sortBy?: DealSort;
  // Поле: направление сортировки
  direction?: 'asc' | 'desc';
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Page<T> = {
  // Поле: записи страницы
  items: T[];
  // Поле: общее число записей
  total: number;
  // Поле: число пропускаемых записей
  offset: number;
  // Поле: размер страницы
  limit: number;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Metrics = {
  // Поле: количество клиентов
  clientsCount: number;
  // Поле: количество сделок
  dealsCount: number;
  // Поле: количество покупок
  purchasesCount: number;
  // Поле: количество отказов
  refusalsCount: number;
  // Поле: доля покупок
  purchaseRate: number | null;
  // Поле: доля отказов
  refusalRate: number | null;
  // Поле: средняя цена в копейках
  averagePriceMinor: number | null;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type PriceBin = Metrics & {
  // Поле: номер элемента
  index: 0 | 1 | 2;
  // Поле: нижняя граница в копейках
  fromMinor: number;
  // Поле: верхняя граница в копейках
  toMinor: number;
  // Поле: включение верхней границы
  upperInclusive: boolean;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type ClientSegment = {
  // Поле: идентификатор клиента
  clientId: Id;
  // Поле: код результата
  code: SegmentCode;
  // Поле: снижение вероятности покупки
  score: number | null;
  // Поле: причина классификации
  reason: 'too_few_deals' | 'single_price' | 'too_few_extreme_bin_deals' | 'non_monotonic' | null;
  // Поле: количество сделок
  dealsCount: number;
  // Поле: наблюдаемая вероятность покупки
  purchaseProbability?: number | null;
  // Поле: вероятности по диапазонам
  priceProbabilities?: PriceBin[];
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type SegmentSummary = Metrics & {
  // Поле: код результата
  code: SegmentCode;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type ComparisonRow = SegmentSummary & {
  // Поле: место сегмента в рейтинге; равные показатели получают одинаковое место
  rank: number | null;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Parameters = {
  // Поле: число диапазонов
  binCount: 3;
  // Поле: минимальное число сделок клиента
  minClientDeals: 6;
  // Поле: минимум наблюдений на краях
  minExtremeBinDeals: 2;
  // Поле: порог средней чувствительности
  mediumScoreFrom: 0.1;
  // Поле: порог высокой чувствительности
  highScoreFrom: 0.3;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type GroupAnalysis = {
  // Поле: код результата
  code: SegmentCode;
  // Поле: основные показатели
  summary: SegmentSummary;
  // Поле: ценовые диапазоны
  priceBins: PriceBin[];
  // Поле: граница роста доли отказов
  refusalIncreaseFromMinor: number | null;
  // Поле: граница роста числа отказов
  refusalCountIncreaseFromMinor: number | null;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type Analysis = {
  // Поле: идентификатор записи
  id: Id;
  // Поле: пакет, срок и период выборки
  scope: Scope;
  // Поле: версия исходных данных
  dataRevision: number;
  // Поле: версия методики
  methodVersion: string;
  // Поле: время расчёта
  computedAt: string;
  // Поле: идентификаторы сделок, на которых основан этот расчёт
  sourceDealIds: Id[];
  // Поле: основные показатели
  summary: Metrics;
  // Поле: ценовые диапазоны
  priceBins: PriceBin[];
  // Поле: сегменты клиентов
  segments: ClientSegment[];
  // Поле: показатели сегментов
  segmentSummary: SegmentSummary[];
  // Поле: анализ отдельных групп
  groupAnalyses: GroupAnalysis[];
  // Поле: граница роста доли отказов
  refusalIncreaseFromMinor: number | null;
  // Поле: граница роста числа отказов
  refusalCountIncreaseFromMinor: number | null;
  // Поле: предупреждения расчёта
  warnings: string[];
  // Поле: пороговые значения методики
  parameters: Parameters;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type DealHistory = {
  // Поле: номер версии сделки
  version: number;
  // Поле: вид изменения
  action: string;
  // Поле: время изменения
  changedAt: string;
  // Поле: сделка
  deal: Deal;
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type ApiError = {
  // Поле: сообщение об ошибке
  error: {
    // Поле: код результата
    code: string;
    // Поле: текст ошибки
    message: string;
    // Поле: ошибки отдельных полей
    fields: {
      // Поле: название ошибочного поля
      path: string;
      // Поле: код результата
      code: string;
      // Поле: текст ошибки
      message: string;
    // Поле: ошибки отдельных полей
    }[];
    // Поле: номер последней загрузки, чтобы запоздавший ответ не заменил новые данные
    requestId: string;
  }; // Завершаем текущий блок
}; // Завершаем текущий блок
// Описываем допустимую структуру данных
export type CompareOptions = {
  // Поле: коды сегментов
  segmentCodes: SegmentCode[];
  // Поле: поле сортировки
  sortBy: 'purchaseRate' | 'averagePriceMinor' | 'dealsCount';
  // Поле: направление сортировки
  direction: 'asc' | 'desc';
}; // Завершаем текущий блок
// Описываем договорённость доступа к данным
export interface PricingGateway {
  // Получаем пакеты услуг
  listProducts(): Promise<{
    // Поле: записи страницы
    items: Product[];
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Получаем клиентов с поиском и пагинацией
  listClients(query: { search?: string; offset?: number; limit?: number }): Promise<
    // Сравниваем значения для текущего условия
    Page<Client> & {
      // Поле: версия исходных данных
      dataRevision: number;
    } // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  >;
  // Создаём клиента
  createClient(input: { displayName: string }): Promise<{
    // Поле: клиент
    client: Client;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Получаем сделки с фильтрами и сортировкой
  listDeals(query: DealQuery): Promise<
    // Сравниваем значения для текущего условия
    Page<Deal> & {
      // Поле: версия исходных данных
      dataRevision: number;
    } // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  >;
  // Создаём сделку
  createDeal(
    // Параметр: входные данные
    input: DealCreate,
    // Параметр: ключ повторной отправки, защищающий от создания одинаковых сделок
    key: string,
  // Сравниваем значения для текущего условия
  ): Promise<{
    // Поле: сделка
    deal: Deal;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Сохраняем изменения сделки
  updateDeal(
    // Параметр: идентификатор записи
    id: Id,
    // Параметр: входные данные
    input: DealCreate,
    // Параметр: версия сделки, которую пользователь начал редактировать
    expectedVersion: number,
  // Сравниваем значения для текущего условия
  ): Promise<{
    // Поле: сделка
    deal: Deal;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Удаляем сделку из текущих расчётов
  deleteDeal(
    // Параметр: идентификатор записи
    id: Id,
    // Параметр: версия сделки, которую пользователь начал редактировать
    expectedVersion: number,
  // Сравниваем значения для текущего условия
  ): Promise<{
    // Поле: идентификатор удалённой сделки
    deletedId: Id;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Получаем версии сделки
  dealHistory(id: Id): Promise<{
    // Поле: записи страницы
    items: DealHistory[];
  // Сравниваем значения для текущего условия
  }>;
  // Получаем снимок исходных сделок
  analysisSources(
    // Параметр: идентификатор записи
    id: Id,
    // Параметр: параметры запроса
    query: {
      // Поле: число пропускаемых записей
      offset?: number;
      // Поле: размер страницы
      limit?: number;
    }, // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  ): Promise<
    // Сравниваем значения для текущего условия
    Page<Deal> & {
      // Поле: идентификатор расчёта
      analysisId: Id;
      // Поле: версия исходных данных
      dataRevision: number;
    } // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  >;
  // Получаем расчёт аналитики
  getAnalytics(scope: Scope): Promise<Analysis>;
  // Получаем данные обзора
  getDashboard(scope: Scope): Promise<{
    // Поле: результат анализа
    analysis: Analysis;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
  // Получаем сегменты клиентов
  listSegments(
    // Параметр: пакет, срок и период выборки
    scope: Scope,
    // Параметр: номер страницы
    page: {
      // Поле: число пропускаемых записей
      offset?: number;
      // Поле: размер страницы
      limit?: number;
    }, // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  ): Promise<
    // Сравниваем значения для текущего условия
    Page<ClientSegment> & {
      // Поле: идентификатор расчёта
      analysisId: Id;
      // Поле: версия исходных данных
      dataRevision: number;
    } // Завершаем текущий блок
  // Сравниваем значения для текущего условия
  >;
  // Сравниваем показатели сегментов
  compareSegments(
    // Параметр: пакет, срок и период выборки
    scope: Scope,
    // Параметр: настройки
    options: CompareOptions,
  // Сравниваем значения для текущего условия
  ): Promise<{
    // Поле: записи страницы
    items: ComparisonRow[];
    // Поле: идентификатор расчёта
    analysisId: Id;
    // Поле: версия исходных данных
    dataRevision: number;
  // Сравниваем значения для текущего условия
  }>;
} // Завершаем текущий блок
// Переменная: коды сегментов
export const segmentCodes: SegmentCode[] = ['low', 'medium', 'high', 'insufficient_data'];
// Переменная: названия сегментов
export const segmentNames: Record<SegmentCode, string> = {
  // Поле: минимальная цена
  low: 'Низкая',
  // Поле: средняя чувствительность
  medium: 'Средняя',
  // Поле: максимальная цена
  high: 'Высокая',
  // Поле: недостаток данных
  insufficient_data: 'Недостаточно данных',
}; // Завершаем текущий блок
// Переменная: пороговые значения методики
export const parameters: Parameters = {
  // Поле: число диапазонов
  binCount: 3,
  // Поле: минимальное число сделок клиента
  minClientDeals: 6,
  // Поле: минимум наблюдений на краях
  minExtremeBinDeals: 2,
  // Поле: порог средней чувствительности
  mediumScoreFrom: 0.1,
  // Поле: порог высокой чувствительности
  highScoreFrom: 0.3,
}; // Завершаем текущий блок
