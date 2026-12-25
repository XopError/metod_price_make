// Подключаем создание Redux-хранилища и действий
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
// Подключаем типы и названия сущностей проекта
import type {
  // Подключаем тип результата анализа
  Analysis,
  // Подключаем тип клиента
  Client,
  // Подключаем тип сделки
  Deal,
  // Подключаем тип полей новой сделки
  DealCreate,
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
import { message } from '../domain/validation';
// Описываем допустимую структуру данных
export type DataMode = 'demo' | 'api';
// Описываем допустимую структуру данных
export type Filters = Pick<
  // Используем тип фильтров сделки
  DealQuery,
  // Передаём указанное текстовое значение
  'search' | 'outcome' | 'segmentCode' | 'priceFromMinor' | 'priceToMinor' | 'offset' | 'sortBy' | 'direction'
// Сравниваем значения для текущего условия
>;
// Описываем допустимую структуру данных
export type PricingData = {
  // Поле: результат анализа
  analysis: Analysis;
  // Поле: список клиентов
  clients: Client[];
  // Поле: список пакетов
  products: Product[];
  // Поле: список сделок
  deals: Page<Deal>;
// Завершаем текущий блок
};
// Описываем допустимую структуру данных
export type PricingState = {
  // Поле: режим работы
  mode: DataMode;
  // Поле: номер смены источника данных
  generation: number;
  // Поле: пакет, срок и период выборки
  scope: Scope;
  // Поле: применённые фильтры
  filters: Filters;
  // Поле: общие данные сайта
  data: PricingData | null;
  // Поле: признак загрузки
  loading: boolean;
  // Поле: сообщение об ошибке
  error: string;
  // Поле: номер запроса
  requestId: string | null;
// Завершаем текущий блок
};
// Описываем допустимую структуру данных
export type PricingRoot = {
  // Поле: состояние проекта ценообразования
  pricing: PricingState;
// Завершаем текущий блок
};
// Описываем допустимую структуру данных
export type PricingServices = {
  // Поле: объект доступа к данным
  gateway: (state: PricingState) => PricingGateway;
// Завершаем текущий блок
};
// Создаём начальное состояние Redux
export function initialPricingState(mode: DataMode = 'api'): PricingState {
  // Возвращаем результат текущей функции
  return {
    // Поле: режим работы
    mode,
    // Поле: номер смены источника данных
    generation: 0,
    // Поле: пакет, срок и период выборки
    scope: { productKey: 'service-package-a', termMonths: 12, currency: 'RUB' },
    // Поле: применённые фильтры
    filters: {},
    // Поле: общие данные сайта
    data: null,
    // Поле: признак загрузки
    loading: true,
    // Поле: сообщение об ошибке
    error: '',
    // Поле: номер запроса
    requestId: null,
  // Завершаем текущий блок
  };
// Завершаем текущий блок
}
// Переменная: pricingThunk
const pricingThunk = createAsyncThunk.withTypes<{
  // Поле: состояние Redux
  state: PricingRoot;
  // Поле: доступ к источнику данных
  extra: PricingServices;
  // Поле: тип текста ошибки
  rejectValue: string;
// Продолжаем вычисление: pricingThunk
}>();
// Загружаем согласованные данные для Redux
export const loadPricing = pricingThunk<
  // Продолжаем вычисление: loadPricing
  PricingData,
  // Разрешаем ещё один вариант типа
  | {
      // Поле: фоновое обновление
      background?: boolean;
    // Завершаем текущий блок
    }
  // Разрешаем ещё один вариант типа
  | undefined
// Продолжаем вычисление: loadPricing
>(
  // Продолжаем вычисление: loadPricing
  'pricing/load',
  // Продолжаем вычисление: loadPricing
  async (_, { getState, extra, rejectWithValue }) => {
    // Загружаем согласованные данные для Redux
    const state = getState().pricing;
    // Загружаем согласованные данные для Redux
    const gateway = extra.gateway(state);
    // Выполняем операцию с обработкой ошибок
    try {
      // Обрабатываем записи последовательно
      for (let attempt = 0; attempt < 3; attempt++) {
        // Загружаем согласованные данные для Redux
        const [dashboard, products, deals, firstClients] = await Promise.all([
          // Продолжаем вычисление: [dashboard, products, deals, firstClients]
          gateway.getDashboard(state.scope),
          // Продолжаем вычисление: [dashboard, products, deals, firstClients]
          gateway.listProducts(),
          // Продолжаем вычисление: [dashboard, products, deals, firstClients]
          gateway.listDeals({ ...state.scope, ...state.filters, limit: 10 }),
          // Продолжаем вычисление: [dashboard, products, deals, firstClients]
          gateway.listClients({ limit: 100 }),
        // Завершаем список
        ]);
        // Загружаем согласованные данные для Redux
        const clients = [...firstClients.items];
        // Загружаем согласованные данные для Redux
        const revisions = [
          // Продолжаем вычисление: версии загруженных наборов
          products.dataRevision,
          // Продолжаем вычисление: версии загруженных наборов
          deals.dataRevision,
          // Продолжаем вычисление: версии загруженных наборов
          firstClients.dataRevision,
          // Продолжаем вычисление: версии загруженных наборов
          dashboard.analysis.dataRevision,
          // Продолжаем вычисление: версии загруженных наборов
          dashboard.dataRevision,
        // Завершаем список
        ];
        // Обрабатываем записи последовательно
        for (let offset = 100; offset < firstClients.total; offset += 100) {
          // Загружаем согласованные данные для Redux
          const page = await gateway.listClients({ offset, limit: 100 });
          // Добавляем запись в результат
          clients.push(...page.items);
          // Добавляем запись в результат
          revisions.push(page.dataRevision);
        // Завершаем текущий блок
        }
        // Сверяем версии загруженных данных
        if (revisions.every((revision) => revision === dashboard.dataRevision)) {
          // Возвращаем результат текущей функции
          return { analysis: dashboard.analysis, products: products.items, clients, deals };
        // Завершаем текущий блок
        }
      // Завершаем текущий блок
      }
      // Возвращаем результат текущей функции
      return rejectWithValue('Данные меняются. Обновите страницу ещё раз.');
    // Обрабатываем ошибку операции
    } catch (error) {
      // Возвращаем результат текущей функции
      return rejectWithValue(message(error));
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  },
  // Продолжаем вычисление: loadPricing
  { condition: (options, { getState }) => !(options?.background && getState().pricing.requestId) },
// Завершаем вызов или выражение
);
// Создаём клиента
export const createClient = pricingThunk<Client, string>(
  // Продолжаем вычисление: createClient
  'pricing/createClient',
  // Продолжаем вычисление: createClient
  async (name, { getState, extra, dispatch, rejectWithValue }) => {
    // Создаём клиента
    const state = getState().pricing;
    // Выполняем операцию с обработкой ошибок
    try {
      // Создаём клиента
      const result = await extra.gateway(state).createClient({ displayName: name });
      // Проверяем, не изменился ли источник данных
      if (getState().pricing.generation === state.generation) {
        // Ждём выполнения действия Redux
        await dispatch(loadPricing());
      // Завершаем текущий блок
      }
      // Возвращаем результат текущей функции
      return result.client;
    // Обрабатываем ошибку операции
    } catch (error) {
      // Возвращаем результат текущей функции
      return rejectWithValue(message(error));
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  },
// Завершаем вызов или выражение
);
// Создаём сделку
export const createDeal = pricingThunk<
  // Продолжаем вычисление: createDeal
  void,
  // Продолжаем вычисление: createDeal
  {
    // Поле: входные данные
    input: DealCreate;
    // Поле: ключ повторной отправки
    key: string;
  // Завершаем текущий блок
  }
// Продолжаем вычисление: createDeal
>('pricing/createDeal', async ({ input, key }, { getState, extra, dispatch, rejectWithValue }) => {
  // Создаём сделку
  const state = getState().pricing;
  // Выполняем операцию с обработкой ошибок
  try {
    // Ждём завершения операции
    await extra.gateway(state).createDeal(input, key);
    // Проверяем, не изменился ли источник данных
    if (getState().pricing.generation === state.generation) {
      // Ждём выполнения действия Redux
      await dispatch(loadPricing());
    // Завершаем текущий блок
    }
  // Обрабатываем ошибку операции
  } catch (error) {
    // Возвращаем результат текущей функции
    return rejectWithValue(message(error));
  // Завершаем текущий блок
  }
// Завершаем текущий блок
});
// Сохраняем изменения сделки
export const updateDeal = pricingThunk<
  // Продолжаем вычисление: updateDeal
  void,
  // Продолжаем вычисление: updateDeal
  {
    // Поле: сделка
    deal: Deal;
    // Поле: входные данные
    input: DealCreate;
  // Завершаем текущий блок
  }
// Продолжаем вычисление: updateDeal
>('pricing/updateDeal', async ({ deal, input }, { getState, extra, dispatch, rejectWithValue }) => {
  // Сохраняем изменения сделки
  const state = getState().pricing;
  // Выполняем операцию с обработкой ошибок
  try {
    // Ждём завершения операции
    await extra.gateway(state).updateDeal(deal.id, input, deal.version ?? 1);
    // Проверяем, не изменился ли источник данных
    if (getState().pricing.generation === state.generation) {
      // Ждём выполнения действия Redux
      await dispatch(loadPricing());
    // Завершаем текущий блок
    }
  // Обрабатываем ошибку операции
  } catch (error) {
    // Возвращаем результат текущей функции
    return rejectWithValue(message(error));
  // Завершаем текущий блок
  }
// Завершаем текущий блок
});
// Удаляем сделку из текущих расчётов
export const deleteDeal = pricingThunk<void, Deal>(
  // Продолжаем вычисление: deleteDeal
  'pricing/deleteDeal',
  // Продолжаем вычисление: deleteDeal
  async (deal, { getState, extra, dispatch, rejectWithValue }) => {
    // Удаляем сделку из текущих расчётов
    const state = getState().pricing;
    // Выполняем операцию с обработкой ошибок
    try {
      // Ждём завершения операции
      await extra.gateway(state).deleteDeal(deal.id, deal.version ?? 1);
      // Проверяем, не изменился ли источник данных
      if (getState().pricing.generation === state.generation) {
        // Ждём выполнения действия Redux
        await dispatch(loadPricing());
      // Завершаем текущий блок
      }
    // Обрабатываем ошибку операции
    } catch (error) {
      // Возвращаем результат текущей функции
      return rejectWithValue(message(error));
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  },
// Завершаем вызов или выражение
);
// Сбрасываем данные предыдущей выборки
function invalidateSelection(state: PricingState) {
  // Обновляем номер запроса
  state.requestId = null;
  // Обновляем общие данные сайта
  state.data = null;
  // Обновляем сообщение об ошибке
  state.error = '';
  // Обновляем признак загрузки
  state.loading = true;
// Завершаем текущий блок
}
// Переменная: pricingSlice
const pricingSlice = createSlice({
  // Поле: название
  name: 'pricing',
  // Поле: начальное состояние
  initialState: initialPricingState(),
  // Поле: обработка обычных действий
  reducers: {
    // Меняем источник данных
    modeChanged(state, action: PayloadAction<DataMode>) {
      // Проверяем условие перед следующим действием
      if (state.mode === action.payload) {
        // Заканчиваем функцию без результата
        return;
      // Завершаем текущий блок
      }
      // Обновляем режим работы
      state.mode = action.payload;
      // Поле: обработка обычных действий
      state.generation++;
      // Сбрасываем данные предыдущей выборки
      invalidateSelection(state);
    // Завершаем текущий блок
    },
    // Меняем пакет, срок и период
    scopeChanged(state, action: PayloadAction<Scope>) {
      // Обновляем пакет, срок и период выборки
      state.scope = action.payload;
      // Обновляем применённые фильтры
      state.filters = {};
      // Сбрасываем данные предыдущей выборки
      invalidateSelection(state);
    // Завершаем текущий блок
    },
    // Меняем фильтры таблицы
    filtersChanged(state, action: PayloadAction<Filters>) {
      // Обновляем применённые фильтры
      state.filters = action.payload;
      // Сбрасываем данные предыдущей выборки
      invalidateSelection(state);
    // Завершаем текущий блок
    },
  // Завершаем текущий блок
  },
  // Поле: обработка результатов асинхронных действий
  extraReducers: (builder) => {
    // Обрабатываем результат асинхронного действия Redux
    builder.addCase(loadPricing.pending, (state, action) => {
      // Обновляем номер запроса
      state.requestId = action.meta.requestId;
      // Обновляем сообщение об ошибке
      state.error = '';
      // Проверяем условие перед следующим действием
      if (!action.meta.arg?.background) {
        // Обновляем признак загрузки
        state.loading = true;
        // Обновляем общие данные сайта
        state.data = null;
      // Завершаем текущий блок
      }
    // Завершаем текущий блок
    });
    // Обрабатываем результат асинхронного действия Redux
    builder.addCase(loadPricing.fulfilled, (state, action) => {
      // Проверяем, относится ли ответ к текущему запросу
      if (state.requestId !== action.meta.requestId) {
        // Заканчиваем функцию без результата
        return;
      // Завершаем текущий блок
      }
      // Обновляем общие данные сайта
      state.data = action.payload;
      // Обновляем признак загрузки
      state.loading = false;
      // Обновляем номер запроса
      state.requestId = null;
    // Завершаем текущий блок
    });
    // Обрабатываем результат асинхронного действия Redux
    builder.addCase(loadPricing.rejected, (state, action) => {
      // Проверяем, относится ли ответ к текущему запросу
      if (state.requestId !== action.meta.requestId) {
        // Заканчиваем функцию без результата
        return;
      // Завершаем текущий блок
      }
      // Обновляем сообщение об ошибке
      state.error = action.payload ?? 'Не удалось загрузить данные';
      // Обновляем признак загрузки
      state.loading = false;
      // Обновляем номер запроса
      state.requestId = null;
    // Завершаем текущий блок
    });
  // Завершаем текущий блок
  },
// Завершаем текущий блок
});
// Переменная: значение
export const { modeChanged, scopeChanged, filtersChanged } = pricingSlice.actions;
// Переменная: selectPricing
export const selectPricing = (state: PricingRoot) => state.pricing;
// Делаем это основным экспортом файла
export default pricingSlice.reducer;
