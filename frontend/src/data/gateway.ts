// Подключаем готовые данные для примера
import fixture from './fixture.json';
// Подключаем analytics
import { analyze, compare } from '../domain/analytics';
// Подключаем типы и названия сущностей проекта
import type {
  // Подключаем тип результата анализа
  Analysis,
  // Подключаем тип сегмента клиента
  ClientSegment,
  // Подключаем тип строки сравнения
  ComparisonRow,
  // Подключаем тип клиента
  Client,
  // Подключаем тип параметров сравнения
  CompareOptions,
  // Подключаем тип сделки
  Deal,
  // Подключаем тип полей новой сделки
  DealCreate,
  // Показываем версии сделки
  DealHistory,
  // Подключаем тип фильтров сделки
  DealQuery,
  // Подключаем тип страницы записей
  Page,
  // Подключаем интерфейс источника данных
  PricingGateway,
  // Подключаем тип пакета услуг
  Product,
  // Подключаем тип параметров выборки
  Scope,
// Завершаем список подключаемых имён
} from '../domain/contracts';
// Подключаем проверки ввода и сообщения ошибок
import { invalid, validateDeal, validateScope } from '../domain/validation';
// Выбираем одну страницу записей
const paging = <T>(
  // Параметр: выбранные записи
  rows: T[],
  // Параметр: параметры запроса
  queryOptions: {
    // Поле: число пропускаемых записей
    offset?: number;
    // Поле: размер страницы
    limit?: number;
  // Завершаем текущий блок
  },
// Продолжаем вычисление: paging
): Page<T> => {
  // Выбираем одну страницу записей
  const offset = queryOptions.offset ?? 0;
  // Выбираем одну страницу записей
  const limit = queryOptions.limit ?? 50;
  // Проверяем условие перед следующим действием
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    // Сообщаем об ошибке входных данных
    invalid('Неверная страница');
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return { items: rows.slice(offset, offset + limit), total: rows.length, offset, limit };
// Завершаем текущий блок
};
// Возвращаем понятную ошибку операции
function fail(code: string, message: string): never {
  // Прерываем операцию с понятной ошибкой
  throw { error: { code, message, fields: [], requestId: crypto.randomUUID() } };
// Завершаем текущий блок
}
// Храним демонстрационные данные в памяти
export class DemoGateway implements PricingGateway {
  // Храним внутренние данные источника
  private clients: Client[] = structuredClone(fixture.clients);
  // Храним внутренние данные источника
  private deals: Deal[] = structuredClone(fixture.deals).map((deal) => ({
    // Добавляем ранее подготовленные поля
    ...deal,
    // Поле: номер версии сделки
    version: 1,
    // Поле: дата изменения
    updatedAt: deal.createdAt,
  // Используем результат выражения
  })) as Deal[];
  // Храним внутренние данные источника
  private products: Product[] = structuredClone(fixture.products);
  // Храним внутренние данные источника
  private revision = 1;
  // Храним внутренние данные источника
  private keys = new Map<
    // Используем строковый тип
    string,
    // Подставляем данные в интерфейс
    {
      // Поле: данные действия или запроса
      payload: string;
      // Поле: ответ API
      response: {
        // Поле: сделка
        deal: Deal;
        // Поле: версия исходных данных
        dataRevision: number;
      // Завершаем текущий блок
      };
    // Завершаем текущий блок
    }
  // Сравниваем значения для текущего условия
  >();
  // Храним внутренние данные источника
  private cache = new Map<string, Analysis>();
  // Храним внутренние данные источника
  private sources = new Map<string, Deal[]>();
  // Храним внутренние данные источника
  private history = new Map<string, DealHistory[]>(
    // Обновляем данные демонстрационного источника
    this.deals.map((deal) => [
      // Используем сделка
      deal.id,
      // Используем результат выражения
      [{ version: 1, action: 'seed', changedAt: deal.createdAt, deal: structuredClone(deal) }],
    // Завершаем список
    ]),
  // Завершаем вызов или выражение
  );
  // Получаем пакеты услуг
  async listProducts() {
    // Возвращаем результат текущей функции
    return { items: structuredClone(this.products), dataRevision: this.revision };
  // Завершаем текущий блок
  }
  // Получаем клиентов с поиском и пагинацией
  async listClients(queryOptions: { search?: string; offset?: number; limit?: number }) {
    // Возвращаем результат текущей функции
    return {
      // Добавляем ранее подготовленные поля
      ...paging(
        // Используем независимая копия данных
        structuredClone(this.clients)
          // Оставляем подходящие записи
          .filter((client) =>
            // Используем клиент
            client.displayName.toLowerCase().includes((queryOptions.search || '').trim().toLowerCase()),
          // Завершаем вызов или выражение
          )
          // Продолжаем обработку полученных данных
          .sort((first, second) => first.id.localeCompare(second.id)),
        // Используем параметры запроса
        queryOptions,
      // Завершаем вызов или выражение
      ),
      // Поле: версия исходных данных
      dataRevision: this.revision,
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  }
  // Создаём клиента
  async createClient(input: { displayName: string }) {
    // Переменная: имя клиента
    const displayName = input.displayName.trim();
    // Проверяем условие перед следующим действием
    if (!displayName || displayName.length > 120) {
      // Сообщаем об ошибке входных данных
      invalid('Имя клиента — от 1 до 120 символов', 'displayName');
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (this.clients.some((client) => client.displayName.toLowerCase() === displayName.toLowerCase())) {
      // Возвращаем понятную ошибку операции
      fail('DUPLICATE_CLIENT', 'Клиент с таким именем уже существует');
    // Завершаем текущий блок
    }
    // Переменная: клиент
    const client = { id: crypto.randomUUID(), displayName };
    // Добавляем запись в результат
    this.clients.push(client);
    // Увеличиваем версию исходных данных
    this.revision++;
    // Возвращаем результат текущей функции
    return { client: structuredClone(client), dataRevision: this.revision };
  // Завершаем текущий блок
  }
  // Храним внутренние данные источника
  private relations(input: DealCreate) {
    // Проверяем поля сделки
    validateDeal(input);
    // Проверяем условие перед следующим действием
    if (!this.clients.some((client) => client.id === input.clientId)) {
      // Сообщаем об ошибке входных данных
      invalid('Клиент не найден', 'clientId');
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (!this.products.some((product) => product.key === input.productKey)) {
      // Сообщаем об ошибке входных данных
      invalid('Пакет не найден', 'productKey');
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  }
  // Храним внутренние данные источника
  private record(deal: Deal, action: string) {
    // Переменная: выбранные записи
    const rows = this.history.get(deal.id) || [];
    // Добавляем запись в результат
    rows.push({
      // Поле: номер версии сделки
      version: deal.version ?? 1,
      // Поле: вид изменения
      action,
      // Поле: время изменения
      changedAt: deal.updatedAt ?? deal.createdAt,
      // Поле: сделка
      deal: structuredClone(deal),
    // Завершаем текущий блок
    });
    // Сохраняем значение по ключу
    this.history.set(deal.id, rows);
  // Завершаем текущий блок
  }
  // Создаём сделку
  async createDeal(input: DealCreate, key: string) {
    // Проверяем поля сделки
    validateDeal(input);
    // Проверяем условие перед следующим действием
    if (!/^[\x21-\x7e]{1,128}$/.test(key)) {
      // Сообщаем об ошибке входных данных
      invalid('Некорректный ключ повторной отправки');
    // Завершаем текущий блок
    }
    // Переменная: тело запроса
    const body = { ...input, comment: input.comment?.trim() || '' };
    // Переменная: данные действия или запроса
    const payload = JSON.stringify(body);
    // Переменная: ответ на предыдущую отправку
    const saved = this.keys.get(key);
    // Проверяем условие перед следующим действием
    if (saved) {
      // Проверяем условие перед следующим действием
      if (saved.payload !== payload) {
        // Возвращаем понятную ошибку операции
        fail('IDEMPOTENCY_CONFLICT', 'Этот ключ уже использован для другой сделки');
      // Завершаем текущий блок
      }
      // Возвращаем результат текущей функции
      return structuredClone(saved.response);
    // Завершаем текущий блок
    }
    // Проверяем клиента и пакет перед сохранением
    this.relations(input);
    // Переменная: текущее время
    const now = new Date().toISOString();
    // Переменная: сделка
    const deal: Deal = { ...body, id: crypto.randomUUID(), createdAt: now, updatedAt: now, version: 1 };
    // Добавляем запись в результат
    this.deals.push(deal);
    // Увеличиваем версию исходных данных
    this.revision++;
    // Записываем изменение в историю сделки
    this.record(deal, 'created');
    // Переменная: ответ API
    const response = { deal: structuredClone(deal), dataRevision: this.revision };
    // Сохраняем значение по ключу
    this.keys.set(key, { payload, response });
    // Возвращаем результат текущей функции
    return structuredClone(response);
  // Завершаем текущий блок
  }
  // Сохраняем изменения сделки
  async updateDeal(id: string, input: DealCreate, expectedVersion: number) {
    // Проверяем клиента и пакет перед сохранением
    this.relations(input);
    // Переменная: номер элемента
    const index = this.deals.findIndex((deal) => deal.id === id);
    // Проверяем условие перед следующим действием
    if (index < 0) {
      // Возвращаем понятную ошибку операции
      fail('NOT_FOUND', 'Сделка не найдена');
    // Завершаем текущий блок
    }
    // Переменная: предыдущая версия записи
    const old = this.deals[index];
    // Проверяем версию перед изменением записи
    if ((old.version ?? 1) !== expectedVersion) {
      // Возвращаем понятную ошибку операции
      fail('VERSION_CONFLICT', 'Сделка уже изменена. Обновите данные.');
    // Завершаем текущий блок
    }
    // Переменная: сделка
    const deal: Deal = {
      // Добавляем ранее подготовленные поля
      ...input,
      // Поле: комментарий к сделке
      comment: input.comment?.trim() || '',
      // Поле: идентификатор записи
      id,
      // Поле: дата создания
      createdAt: old.createdAt,
      // Поле: дата изменения
      updatedAt: new Date().toISOString(),
      // Поле: номер версии сделки
      version: expectedVersion + 1,
    // Завершаем текущий блок
    };
    // Обновляем данные демонстрационного источника
    this.deals[index] = deal;
    // Увеличиваем версию исходных данных
    this.revision++;
    // Записываем изменение в историю сделки
    this.record(deal, 'updated');
    // Возвращаем результат текущей функции
    return { deal: structuredClone(deal), dataRevision: this.revision };
  // Завершаем текущий блок
  }
  // Удаляем сделку из текущих расчётов
  async deleteDeal(id: string, expectedVersion: number) {
    // Переменная: номер элемента
    const index = this.deals.findIndex((deal) => deal.id === id);
    // Проверяем условие перед следующим действием
    if (index < 0) {
      // Возвращаем понятную ошибку операции
      fail('NOT_FOUND', 'Сделка не найдена');
    // Завершаем текущий блок
    }
    // Переменная: предыдущая версия записи
    const old = this.deals[index];
    // Проверяем версию перед изменением записи
    if ((old.version ?? 1) !== expectedVersion) {
      // Возвращаем понятную ошибку операции
      fail('VERSION_CONFLICT', 'Сделка уже изменена. Обновите данные.');
    // Завершаем текущий блок
    }
    // Записываем изменение в историю сделки
    this.record({ ...old, version: expectedVersion + 1, updatedAt: new Date().toISOString() }, 'deleted');
    // Удаляем сделку из текущего списка
    this.deals.splice(index, 1);
    // Увеличиваем версию исходных данных
    this.revision++;
    // Возвращаем результат текущей функции
    return { deletedId: id, dataRevision: this.revision };
  // Завершаем текущий блок
  }
  // Получаем версии сделки
  async dealHistory(id: string) {
    // Переменная: выбранные записи
    const rows = this.history.get(id);
    // Проверяем условие перед следующим действием
    if (!rows) {
      // Возвращаем понятную ошибку операции
      fail('NOT_FOUND', 'Сделка не найдена');
    // Завершаем текущий блок
    }
    // Возвращаем результат текущей функции
    return { items: structuredClone(rows) };
  // Завершаем текущий блок
  }
  // Получаем расчёт аналитики
  async getAnalytics(scope: Scope) {
    // Проверяем параметры выборки
    validateScope(scope);
    // Проверяем условие перед следующим действием
    if (!this.products.some((product) => product.key === scope.productKey)) {
      // Сообщаем об ошибке входных данных
      invalid('Пакет не найден', 'productKey');
    // Завершаем текущий блок
    }
    // Переменная: ключ повторной отправки
    const key = JSON.stringify([
      // Продолжаем вычисление: ключ повторной отправки
      scope.productKey,
      // Продолжаем вычисление: ключ повторной отправки
      scope.termMonths,
      // Продолжаем вычисление: ключ повторной отправки
      scope.currency,
      // Продолжаем вычисление: ключ повторной отправки
      scope.dateFrom || null,
      // Продолжаем вычисление: ключ повторной отправки
      scope.dateTo || null,
      // Обновляем данные демонстрационного источника
      this.revision,
    // Завершаем список
    ]);
    // Проверяем условие перед следующим действием
    if (!this.cache.has(key)) {
      // Переменная: выбранные записи
      const rows = this.deals.filter(
        // Продолжаем вычисление: выбранные записи
        (deal) =>
          // Продолжаем вычисление: выбранные записи
          deal.productKey === scope.productKey &&
          // Продолжаем вычисление: выбранные записи
          deal.termMonths === scope.termMonths &&
          // Продолжаем вычисление: выбранные записи
          deal.currency === scope.currency &&
          // Продолжаем вычисление: выбранные записи
          (!scope.dateFrom || deal.occurredOn >= scope.dateFrom) &&
          // Продолжаем вычисление: выбранные записи
          (!scope.dateTo || deal.occurredOn <= scope.dateTo),
      // Завершаем вызов или выражение
      );
      // Переменная: полученный результат
      const result = analyze(rows, scope, this.revision);
      // Сохраняем значение по ключу
      this.cache.set(key, result);
      // Сохраняем значение по ключу
      this.sources.set(result.id, structuredClone(rows));
    // Завершаем текущий блок
    }
    // Возвращаем результат текущей функции
    return structuredClone(this.cache.get(key)!);
  // Завершаем текущий блок
  }
  // Получаем снимок исходных сделок
  async analysisSources(
    // Параметр: идентификатор записи
    id: string,
    // Параметр: параметры запроса
    queryOptions: {
      // Поле: число пропускаемых записей
      offset?: number;
      // Поле: размер страницы
      limit?: number;
    // Завершаем текущий блок
    },
  // Начинаем тело функции или условия
  ) {
    // Переменная: исходные записи
    const source = this.sources.get(id);
    // Переменная: результат анализа
    const analysis = [...this.cache.values()].find((first) => first.id === id);
    // Проверяем условие перед следующим действием
    if (!source || !analysis) {
      // Возвращаем понятную ошибку операции
      fail('NOT_FOUND', 'Расчёт не найден');
    // Завершаем текущий блок
    }
    // Возвращаем результат текущей функции
    return {
      // Добавляем ранее подготовленные поля
      ...paging(structuredClone(source), queryOptions),
      // Поле: идентификатор расчёта
      analysisId: id,
      // Поле: версия исходных данных
      dataRevision: analysis.dataRevision,
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  }
  // Получаем данные обзора
  async getDashboard(scope: Scope) {
    // Переменная: результат анализа
    const analysis = await this.getAnalytics(scope);
    // Возвращаем результат текущей функции
    return { analysis, dataRevision: analysis.dataRevision };
  // Завершаем текущий блок
  }
  // Получаем сделки с фильтрами и сортировкой
  async listDeals(queryOptions: DealQuery) {
    // Переменная: пакет, срок и период выборки
    const scope: Scope = {
      // Поле: код пакета
      productKey: queryOptions.productKey,
      // Поле: срок в месяцах
      termMonths: queryOptions.termMonths,
      // Поле: валюта
      currency: queryOptions.currency,
      // Добавляем ранее подготовленные поля
      ...(queryOptions.dateFrom ? { dateFrom: queryOptions.dateFrom } : {}),
      // Добавляем ранее подготовленные поля
      ...(queryOptions.dateTo ? { dateTo: queryOptions.dateTo } : {}),
    // Завершаем текущий блок
    };
    // Переменная: результат анализа
    const analysis = await this.getAnalytics(scope);
    // Переменная: исходные записи
    const source = new Set(analysis.sourceDealIds);
    // Переменная: сегменты клиентов
    const segments = new Map(analysis.segments.map((segment) => [segment.clientId, segment.code]));
    // Проверяем условие перед следующим действием
    if (
      // Сравниваем значения для текущего условия
      (queryOptions.priceFromMinor !== undefined &&
        // Используем результат выражения
        (!Number.isSafeInteger(queryOptions.priceFromMinor) ||
          // Сравниваем значения для текущего условия
          queryOptions.priceFromMinor < 1 ||
          // Сравниваем значения для текущего условия
          queryOptions.priceFromMinor > 1e12)) ||
      // Сравниваем значения для текущего условия
      (queryOptions.priceToMinor !== undefined &&
        // Используем результат выражения
        (!Number.isSafeInteger(queryOptions.priceToMinor) ||
          // Сравниваем значения для текущего условия
          queryOptions.priceToMinor < 1 ||
          // Сравниваем значения для текущего условия
          queryOptions.priceToMinor > 1e12)) ||
      // Сравниваем значения для текущего условия
      (queryOptions.priceFromMinor !== undefined &&
        // Сравниваем значения для текущего условия
        queryOptions.priceToMinor !== undefined &&
        // Сравниваем значения для текущего условия
        queryOptions.priceFromMinor > queryOptions.priceToMinor)
    // Начинаем тело функции или условия
    ) {
      // Сообщаем об ошибке входных данных
      invalid('Проверьте границы цены');
    // Завершаем текущий блок
    }
    // Переменная: текст поиска без лишних пробелов
    const searchText = (queryOptions.search || '').trim().toLowerCase();
    // Переменная: выбранные записи
    const rows = this.deals.filter((deal) => {
      // Проверяем условие перед следующим действием
      if (!source.has(deal.id)) return false;
      // Проверяем условие перед следующим действием
      if (queryOptions.outcome && deal.outcome !== queryOptions.outcome) return false;
      // Проверяем условие перед следующим действием
      if (queryOptions.segmentCode && segments.get(deal.clientId) !== queryOptions.segmentCode) return false;
      // Проверяем корректность цены или её границ
      if (queryOptions.priceFromMinor !== undefined && deal.priceMinor < queryOptions.priceFromMinor)
        // Возвращаем результат текущей функции
        return false;
      // Проверяем корректность цены или её границ
      if (queryOptions.priceToMinor !== undefined && deal.priceMinor > queryOptions.priceToMinor)
        // Возвращаем результат текущей функции
        return false;
      // Переменная: выбранные записи
      const client = this.clients.find((client) => client.id === deal.clientId)!;
      // Возвращаем результат текущей функции
      return client.displayName.toLowerCase().includes(searchText);
    // Завершаем текущий блок
    });
    // Переменная: поле сортировки
    const sort = queryOptions.sortBy ?? 'occurredOn';
    // Переменная: направление сортировки
    const direction = queryOptions.direction ?? 'desc';
    // Проверяем условие перед следующим действием
    if (
      // Проверяем цену предложения
      !['occurredOn', 'createdAt', 'priceMinor', 'client', 'outcome'].includes(sort) ||
      // Используем результат выражения
      !['asc', 'desc'].includes(direction)
    // Начинаем тело функции или условия
    ) {
      // Сообщаем об ошибке входных данных
      invalid('Некорректная сортировка');
    // Завершаем текущий блок
    }
    // Переменная: значение
    const value = (deal: Deal) =>
      // Обновляем значение: поле сортировки
      sort === 'client'
        // Продолжаем вычисление: значение
        ? this.clients.find((client) => client.id === deal.clientId)!.displayName.toLowerCase()
        // Продолжаем вычисление: значение
        : deal[sort as 'occurredOn' | 'createdAt' | 'priceMinor' | 'outcome'];
    // Упорядочиваем строки по выбранному показателю
    rows.sort((first, second) => {
      // Переменная: первое сравниваемое значение
      const firstValue = value(first);
      // Переменная: второе сравниваемое значение
      const secondValue = value(second);
      // Переменная: результат сравнения
      let order = 0;
      // Проверяем условие перед следующим действием
      if (firstValue < secondValue) order = -1;
      // Проверяем условие перед следующим действием
      if (firstValue > secondValue) order = 1;
      // Проверяем условие перед следующим действием
      if (direction === 'desc') order = -order;
      // Проверяем условие перед следующим действием
      if (order !== 0) return order;
      // Переменная: порядок по дате создания
      const dateOrder = second.createdAt.localeCompare(first.createdAt);
      // Проверяем условие перед следующим действием
      if (dateOrder !== 0) return dateOrder;
      // Возвращаем результат текущей функции
      return first.id.localeCompare(second.id);
    // Завершаем текущий блок
    });
    // Возвращаем результат текущей функции
    return { ...paging(structuredClone(rows), queryOptions), dataRevision: analysis.dataRevision };
  // Завершаем текущий блок
  }
  // Получаем сегменты клиентов
  async listSegments(
    // Параметр: пакет, срок и период выборки
    scope: Scope,
    // Параметр: параметры запроса
    queryOptions: {
      // Поле: число пропускаемых записей
      offset?: number;
      // Поле: размер страницы
      limit?: number;
    // Завершаем текущий блок
    },
  // Начинаем тело функции или условия
  ) {
    // Переменная: результат анализа
    const analysis = await this.getAnalytics(scope);
    // Возвращаем результат текущей функции
    return {
      // Добавляем ранее подготовленные поля
      ...paging(analysis.segments, queryOptions),
      // Поле: идентификатор расчёта
      analysisId: analysis.id,
      // Поле: версия исходных данных
      dataRevision: analysis.dataRevision,
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  }
  // Сравниваем показатели сегментов
  async compareSegments(scope: Scope, options: CompareOptions) {
    // Проверяем условие перед следующим действием
    if (
      // Сравниваем значения для текущего условия
      options.segmentCodes.length < 2 ||
      // Сравниваем значения для текущего условия
      new Set(options.segmentCodes).size !== options.segmentCodes.length
    // Начинаем тело функции или условия
    ) {
      // Сообщаем об ошибке входных данных
      invalid('Выберите минимум два разных сегмента');
    // Завершаем текущий блок
    }
    // Переменная: результат анализа
    const analysis = await this.getAnalytics(scope);
    // Возвращаем результат текущей функции
    return {
      // Поле: записи страницы
      items: compare(analysis, options),
      // Поле: идентификатор расчёта
      analysisId: analysis.id,
      // Поле: версия исходных данных
      dataRevision: analysis.dataRevision,
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  }
// Завершаем текущий блок
}
// Собираем параметры URL
function query(input: object) {
  // Переменная: поиск по имени клиента
  const search = new URLSearchParams();
  // Обрабатываем записи последовательно
  for (const [key, value] of Object.entries(input)) {
    // Проверяем условие перед следующим действием
    if (value !== undefined && value !== '') {
      // Переменная: values
      const values = Array.isArray(value) ? value : [value];
      // Обрабатываем записи последовательно
      for (const item of values) {
        // Используем поиск по имени клиента
        search.append(key, String(item));
      // Завершаем текущий блок
      }
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return search.toString();
// Завершаем текущий блок
}
// Работаем с серверным API
export class HttpGateway implements PricingGateway {
  // Сохраняем настройки создаваемого объекта
  constructor(private base = '/api/v1') {}
  // Храним внутренние данные источника
  private async request<T>(path: string, body?: object, key?: string, method?: string): Promise<T> {
    // Переменная: ответ API
    let response: Response;
    // Переменная: управление отменой запроса
    const controller = new AbortController();
    // Переменная: таймер
    const timer = window.setTimeout(() => controller.abort(), 15000);
    // Выполняем операцию с обработкой ошибок
    try {
      // Ждём завершения операции
      response = await fetch(this.base + path, {
        // Поле: сигнал отмены
        signal: controller.signal,
        // Поле: метод HTTP
        method: method || (body ? 'POST' : 'GET'),
        // Поле: заголовки запроса
        headers: {
          // Добавляем ранее подготовленные поля
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          // Добавляем ранее подготовленные поля
          ...(key ? { 'Idempotency-Key': key } : {}),
        // Завершаем текущий блок
        },
        // Добавляем ранее подготовленные поля
        ...(body ? { body: JSON.stringify(body) } : {}),
      // Завершаем текущий блок
      });
    // Обрабатываем ошибку операции
    } catch {
      // Прерываем операцию с понятной ошибкой
      throw {
        // Поле: сообщение об ошибке
        error: {
          // Поле: код результата
          code: 'NETWORK_ERROR',
          // Поле: текст ошибки
          message: 'Сервер недоступен или не ответил вовремя. Повторите запрос.',
          // Поле: ошибки отдельных полей
          fields: [],
          // Поле: номер запроса
          requestId: crypto.randomUUID(),
        // Завершаем текущий блок
        },
      // Завершаем текущий блок
      };
    // Выполняем очистку при любом результате
    } finally {
      // Останавливаем таймер
      window.clearTimeout(timer);
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (!response.ok) {
      // Переменная: сообщение об ошибке
      let error;
      // Выполняем операцию с обработкой ошибок
      try {
        // Ждём завершения операции
        error = await response.json();
      // Обрабатываем ошибку операции
      } catch {
        // Обновляем значение: сообщение об ошибке
        error = {
          // Поле: сообщение об ошибке
          error: {
            // Поле: код результата
            code: 'INTERNAL_ERROR',
            // Поле: текст ошибки
            message: 'Ошибка сервера',
            // Поле: ошибки отдельных полей
            fields: [],
            // Поле: номер запроса
            requestId: response.headers.get('X-Request-Id') || '',
          // Завершаем текущий блок
          },
        // Завершаем текущий блок
        };
      // Завершаем текущий блок
      }
      // Прерываем операцию с понятной ошибкой
      throw error;
    // Завершаем текущий блок
    }
    // Возвращаем результат текущей функции
    return response.json();
  // Завершаем текущий блок
  }
  // Получаем пакеты услуг
  listProducts() {
    // Возвращаем результат текущей функции
    return this.request<{ items: Product[]; dataRevision: number }>('/products');
  // Завершаем текущий блок
  }
  // Получаем клиентов с поиском и пагинацией
  listClients(queryOptions: { search?: string; offset?: number; limit?: number }) {
    // Возвращаем результат текущей функции
    return this.request<Page<Client> & { dataRevision: number }>('/clients?' + query(queryOptions));
  // Завершаем текущий блок
  }
  // Создаём клиента
  createClient(input: { displayName: string }) {
    // Возвращаем результат текущей функции
    return this.request<{ client: Client; dataRevision: number }>('/clients', input);
  // Завершаем текущий блок
  }
  // Получаем сделки с фильтрами и сортировкой
  listDeals(queryOptions: DealQuery) {
    // Возвращаем результат текущей функции
    return this.request<Page<Deal> & { dataRevision: number }>('/deals?' + query(queryOptions));
  // Завершаем текущий блок
  }
  // Создаём сделку
  createDeal(input: DealCreate, key: string) {
    // Возвращаем результат текущей функции
    return this.request<{ deal: Deal; dataRevision: number }>('/deals', input, key);
  // Завершаем текущий блок
  }
  // Сохраняем изменения сделки
  updateDeal(id: string, input: DealCreate, expectedVersion: number) {
    // Возвращаем результат текущей функции
    return this.request<{ deal: Deal; dataRevision: number }>(
      // Передаём указанное текстовое значение
      '/deals/' + encodeURIComponent(id),
      // Подставляем данные в интерфейс
      { ...input, expectedVersion },
      // Этот необязательный аргумент не передаём
      undefined,
      // Передаём указанное текстовое значение
      'PUT',
    // Завершаем вызов или выражение
    );
  // Завершаем текущий блок
  }
  // Удаляем сделку из текущих расчётов
  deleteDeal(id: string, expectedVersion: number) {
    // Возвращаем результат текущей функции
    return this.request<{ deletedId: string; dataRevision: number }>(
      // Передаём указанное текстовое значение
      '/deals/' + encodeURIComponent(id) + '?' + query({ expectedVersion }),
      // Этот необязательный аргумент не передаём
      undefined,
      // Этот необязательный аргумент не передаём
      undefined,
      // Передаём указанное текстовое значение
      'DELETE',
    // Завершаем вызов или выражение
    );
  // Завершаем текущий блок
  }
  // Получаем версии сделки
  dealHistory(id: string) {
    // Возвращаем результат текущей функции
    return this.request<{ items: DealHistory[] }>('/deals/' + encodeURIComponent(id) + '/history');
  // Завершаем текущий блок
  }
  // Получаем снимок исходных сделок
  analysisSources(
    // Параметр: идентификатор записи
    id: string,
    // Параметр: параметры запроса
    queryOptions: {
      // Поле: число пропускаемых записей
      offset?: number;
      // Поле: размер страницы
      limit?: number;
    // Завершаем текущий блок
    },
  // Начинаем тело функции или условия
  ) {
    // Возвращаем результат текущей функции
    return this.request<Page<Deal> & { analysisId: string; dataRevision: number }>(
      // Передаём указанное текстовое значение
      '/analyses/' + encodeURIComponent(id) + '/sources?' + query(queryOptions),
    // Завершаем вызов или выражение
    );
  // Завершаем текущий блок
  }
  // Получаем расчёт аналитики
  getAnalytics(scope: Scope) {
    // Возвращаем результат текущей функции
    return this.request<Analysis>('/analytics?' + query(scope));
  // Завершаем текущий блок
  }
  // Получаем данные обзора
  getDashboard(scope: Scope) {
    // Возвращаем результат текущей функции
    return this.request<{ analysis: Analysis; dataRevision: number }>('/dashboard?' + query(scope));
  // Завершаем текущий блок
  }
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
    // Завершаем текущий блок
    },
  // Начинаем тело функции или условия
  ) {
    // Возвращаем результат текущей функции
    return this.request<Page<ClientSegment> & { analysisId: string; dataRevision: number }>(
      // Передаём указанное текстовое значение
      '/segments?' + query({ ...scope, ...page }),
    // Завершаем вызов или выражение
    );
  // Завершаем текущий блок
  }
  // Сравниваем показатели сегментов
  compareSegments(scope: Scope, options: CompareOptions) {
    // Возвращаем результат текущей функции
    return this.request<{ items: ComparisonRow[]; analysisId: string; dataRevision: number }>(
      // Передаём указанное текстовое значение
      '/comparisons?' +
        // Собираем параметры URL
        query({
          // Добавляем ранее подготовленные поля
          ...scope,
          // Поле: фильтр по сегменту
          segmentCode: options.segmentCodes,
          // Поле: поле сортировки
          sortBy: options.sortBy,
          // Поле: направление сортировки
          direction: options.direction,
        // Завершаем текущий блок
        }),
    // Завершаем вызов или выражение
    );
  // Завершаем текущий блок
  }
// Завершаем текущий блок
}
