// Подключаем инструменты автоматических проверок
import { describe, expect, it, vi } from 'vitest';
// Подключаем store
import { createPricingStore } from '../src/store';
// Подключаем состояние и действия проекта
import {
  // Создаём клиента
  createClient,
  // Создаём сделку
  createDeal,
  // Удаляем сделку из текущих расчётов
  deleteDeal,
  // Меняем фильтры таблицы
  filtersChanged,
  // Загружаем согласованные данные для Redux
  loadPricing,
  // Меняем источник данных
  modeChanged,
  // Меняем пакет, срок и период
  scopeChanged,
  // Сохраняем изменения сделки
  updateDeal,
// Завершаем список подключаемых имён
} from '../src/store/pricingSlice';
// Подключаем источники серверных и демоданных
import { DemoGateway } from '../src/data/gateway';
// Подключаем готовые данные для примера
import fixture from '../src/data/fixture.json';
// Подключаем типы и названия сущностей проекта
import type { DealCreate, PricingGateway } from '../src/domain/contracts';
// Подключаем проверки ввода и сообщения ошибок
import { message } from '../src/domain/validation';

// Переменная: пакет, срок и период выборки
const scope = { productKey: 'service-package-a', termMonths: 12, currency: 'RUB' } as const;
// Переменная: входные данные
const input: DealCreate = {
  // Добавляем ранее подготовленные поля
  ...scope,
  // Поле: идентификатор клиента
  clientId: fixture.clients[0].id,
  // Поле: цена в копейках
  priceMinor: 1550030,
  // Поле: покупка или отказ
  outcome: 'purchase',
  // Поле: дата сделки
  occurredOn: '2026-09-01',
// Завершаем текущий блок
};

// Сравниваем значения для текущего условия
function deferred<T>() {
  // Переменная: resolve
  let resolve!: (value: T) => void;
  // Переменная: promise
  const promise = new Promise<T>((done) => {
    // Обновляем значение: resolve
    resolve = done;
  // Завершаем текущий блок
  });
  // Возвращаем результат текущей функции
  return { promise, resolve };
// Завершаем текущий блок
}

// Группируем проверки поведения
describe('pricing Redux store', () => {
  // Проверяем описанный сценарий
  it('enables DevTools for the local production build flag and supports disabling it', async () => {
    // Переменная: toolkit
    const toolkit = await import('@reduxjs/toolkit');
    // Переменная: configure
    const configure = vi.fn(toolkit.configureStore);
    // Настраиваем окружение проверки
    vi.stubEnv('DEV', false);
    // Настраиваем окружение проверки
    vi.stubEnv('VITE_REDUX_DEVTOOLS', 'true');
    // Настраиваем окружение проверки
    vi.resetModules();
    // Настраиваем окружение проверки
    vi.doMock('@reduxjs/toolkit', () => ({ ...toolkit, configureStore: configure }));
    // Выполняем операцию с обработкой ошибок
    try {
      // Переменная: значение
      const { createPricingStore: createFreshStore } = await import('../src/store');
      // Используем createFreshStore
      createFreshStore();
      // Проверяем ожидаемый результат
      expect(configure).toHaveBeenLastCalledWith(
        // Используем expect
        expect.objectContaining({
          // Поле: подключение расширения Redux DevTools
          devTools: { name: 'Методика ценообразования' },
        // Завершаем текущий блок
        }),
      // Завершаем вызов или выражение
      );
      // Настраиваем окружение проверки
      vi.stubEnv('VITE_REDUX_DEVTOOLS', 'false');
      // Используем createFreshStore
      createFreshStore();
      // Проверяем ожидаемый результат
      expect(configure).toHaveBeenLastCalledWith(expect.objectContaining({ devTools: false }));
    // Выполняем очистку при любом результате
    } finally {
      // Настраиваем окружение проверки
      vi.doUnmock('@reduxjs/toolkit');
      // Настраиваем окружение проверки
      vi.unstubAllEnvs();
      // Настраиваем окружение проверки
      vi.resetModules();
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('refreshes deals and all metrics after creating, editing and deleting', async () => {
    // Переменная: хранилище Redux
    const store = createPricingStore({ mode: 'demo' });
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Переменная: original
    const original = store.getState().pricing.data!.analysis.summary;
    // Переменная: клиент
    const client = await store.dispatch(createClient('Клиент Redux')).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.clients.some((row) => row.id === client.id)).toBe(true);
    // Переменная: dealInput
    const dealInput = { ...input, clientId: client.id };
    // Ждём выполнения действия Redux
    await store.dispatch(createDeal({ input: dealInput, key: 'redux-crud' })).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.analysis.summary.dealsCount).toBe(original.dealsCount + 1);
    // Переменная: создание записи
    const created = (await store.getGateway().listDeals({ ...scope, search: client.displayName })).items[0];
    // Ждём выполнения действия Redux
    await store.dispatch(updateDeal({ deal: created, input: { ...dealInput, outcome: 'refusal' } })).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.analysis.summary.refusalsCount).toBe(original.refusalsCount + 1);
    // Ждём выполнения действия Redux
    await store.dispatch(deleteDeal({ ...created, version: 2 })).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.analysis.summary).toEqual(original);
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('combines and resets filters, and clears them when the scope changes', async () => {
    // Переменная: хранилище Redux
    const store = createPricingStore({ mode: 'demo' });
    // Передаём действие в Redux
    store.dispatch(filtersChanged({ outcome: 'refusal', priceFromMinor: 1000000 }));
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Проверяем ожидаемый результат
    expect(
      // Используем хранилище Redux
      store
        // Продолжаем обработку полученных данных
        .getState()
        // Продолжаем обработку полученных данных
        .pricing.data!.deals.items.every((row) => row.outcome === 'refusal' && row.priceMinor >= 1000000),
    // Используем результат выражения
    ).toBe(true);
    // Передаём действие в Redux
    store.dispatch(filtersChanged({}));
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.deals.total).toBe(24);
    // Передаём действие в Redux
    store.dispatch(filtersChanged({ search: 'Клиент' }));
    // Передаём действие в Redux
    store.dispatch(scopeChanged({ ...scope, productKey: 'service-package-b' }));
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.filters).toEqual({});
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('discards an older response and an invalidated selection response', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Переменная: первая сравниваемая запись
    const first = await gateway.getDashboard(scope);
    // Переменная: delayed
    const delayed = deferred<typeof first>();
    // Настраиваем окружение проверки
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(delayed.promise);
    // Переменная: хранилище Redux
    const store = createPricingStore({ gatewayFactory: () => gateway });
    // Переменная: oldRequest
    const oldRequest = store.dispatch(loadPricing());
    // Передаём действие в Redux
    store.dispatch(scopeChanged({ ...scope, productKey: 'service-package-b' }));
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Используем delayed
    delayed.resolve(first);
    // Ждём завершения операции
    await oldRequest;
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.analysis.scope.productKey).toBe('service-package-b');

    // Переменная: признак выполняемой операции
    const pending = deferred<typeof first>();
    // Настраиваем окружение проверки
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(pending.promise);
    // Переменная: invalidated
    const invalidated = store.dispatch(loadPricing());
    // Передаём действие в Redux
    store.dispatch(filtersChanged({ outcome: 'purchase' }));
    // Используем признак выполняемой операции
    pending.resolve(first);
    // Ждём завершения операции
    await invalidated;
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data).toBeNull();
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('retries mixed revisions and reports actionable load and mutation errors', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Переменная: original
    const original = await gateway.listProducts();
    // Переменная: список пакетов
    const products = vi
      // Продолжаем вычисление: список пакетов
      .spyOn(gateway, 'listProducts')
      // Продолжаем вычисление: список пакетов
      .mockResolvedValueOnce({ ...original, dataRevision: -1 });
    // Переменная: хранилище Redux
    const store = createPricingStore({ gatewayFactory: () => gateway });
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Проверяем ожидаемый результат
    expect(products).toHaveBeenCalledTimes(2);
    // Настраиваем окружение проверки
    vi.spyOn(gateway, 'getDashboard').mockRejectedValueOnce(new Error('Сеть недоступна'));
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing());
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.error).toBe('Сеть недоступна');
    // Переменная: ошибка запроса
    const rejected = await store.dispatch(createDeal({ input: { ...input, priceMinor: 0 }, key: 'invalid' }));
    // Проверяем ожидаемый результат
    expect(createDeal.rejected.match(rejected)).toBe(true);
    // Проверяем условие перед следующим действием
    if (createDeal.rejected.match(rejected)) expect(message(rejected.payload)).toBe('Некорректная цена');
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.error).toBe('');
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('isolates a mutation finishing after a mode switch and resets demo sessions', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Переменная: полученный результат
    const result = await gateway.createClient({ displayName: 'Отложенный клиент' });
    // Переменная: признак выполняемой операции
    const pending = deferred<typeof result>();
    // Настраиваем окружение проверки
    vi.spyOn(gateway, 'createClient').mockReturnValueOnce(pending.promise);
    // Переменная: создание источника данных
    const factory = vi.fn((mode: string): PricingGateway => (mode === 'demo' ? gateway : new DemoGateway()));
    // Переменная: хранилище Redux
    const store = createPricingStore({ mode: 'demo', gatewayFactory: factory });
    // Переменная: mutation
    const mutation = store.dispatch(createClient('Отложенный клиент'));
    // Передаём действие в Redux
    store.dispatch(modeChanged('api'));
    // Ждём выполнения действия Redux
    await store.dispatch(loadPricing()).unwrap();
    // Переменная: before
    const before = store.getState().pricing.data;
    // Используем признак выполняемой операции
    pending.resolve(result);
    // Ждём завершения операции
    await mutation.unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data).toBe(before);
    // Передаём действие в Redux
    store.dispatch(modeChanged('demo'));
    // Используем хранилище Redux
    store.getGateway();
    // Проверяем ожидаемый результат
    expect(factory.mock.calls.map((call) => call[0])).toEqual(['demo', 'api', 'demo']);
  // Завершаем текущий блок
  });

  // Проверяем описанный сценарий
  it('loads all client pages and suppresses overlapping background polls', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Обрабатываем записи последовательно
    for (let index = 0; index < 100; index++)
      // Ждём завершения операции
      await gateway.createClient({ displayName: 'Пагинация ' + index });
    // Переменная: данные обзора
    const dashboard = await gateway.getDashboard(scope);
    // Переменная: признак выполняемой операции
    const pending = deferred<typeof dashboard>();
    // Настраиваем окружение проверки
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(pending.promise);
    // Переменная: хранилище Redux
    const store = createPricingStore({ mode: 'demo', gatewayFactory: () => gateway });
    // Отправляем HTTP-запрос
    const request = store.dispatch(loadPricing());
    // Переменная: skipped
    const skipped = await store.dispatch(loadPricing({ background: true }));
    // Проверяем ожидаемый результат
    expect(loadPricing.rejected.match(skipped) && skipped.meta.condition).toBe(true);
    // Используем признак выполняемой операции
    pending.resolve(dashboard);
    // Ждём завершения операции
    await request.unwrap();
    // Проверяем ожидаемый результат
    expect(store.getState().pricing.data!.clients).toHaveLength(104);
    // Проверяем ожидаемый результат
    expect(JSON.parse(JSON.stringify(store.getState()))).toEqual(store.getState());
  // Завершаем текущий блок
  });
// Завершаем текущий блок
});
