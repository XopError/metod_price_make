// Подключаем создание Redux-хранилища и действий
import { configureStore } from '@reduxjs/toolkit';
// Подключаем источники серверных и демоданных
import { DemoGateway, HttpGateway } from '../data/gateway';
// Подключаем типы и названия сущностей проекта
import type { PricingGateway } from '../domain/contracts';
// Подключаем состояние и действия проекта
import pricingReducer, { initialPricingState, type DataMode, type PricingServices } from './pricingSlice';
// Создаём общее хранилище и подключаем обработку асинхронных действий
export function createPricingStore(
  // Параметр: настройки
  options: {
    // Поле: режим работы
    mode?: DataMode;
    // Поле: создание источника по выбранному режиму
    gatewayFactory?: (mode: DataMode) => PricingGateway;
  // Используем пустые настройки по умолчанию
  } = {},
// Начинаем тело функции или условия
) {
  // Переменная: номер смены источника; по нему отбрасываем старые запросы
  let generation = -1;
  // Переменная: объект доступа к данным
  let gateway: PricingGateway;
  // Переменная: создание источника данных
  const factory =
    // Продолжаем вычисление: создание источника данных
    options.gatewayFactory ?? ((mode) => (mode === 'demo' ? new DemoGateway() : new HttpGateway()));
  // Переменная: доступ к API и демоданным
  const services: PricingServices = {
    // Продолжаем вычисление: доступ к API и демоданным
    gateway(state) {
      // Проверяем, не изменился ли источник данных
      if (generation !== state.generation) {
        // Обновляем значение: объект доступа к данным
        gateway = factory(state.mode);
        // Обновляем значение: номер смены источника; по нему отбрасываем старые запросы
        generation = state.generation;
      } // Завершаем текущий блок
      // Возвращаем результат текущей функции
      return gateway;
    }, // Завершаем текущий блок
  }; // Завершаем текущий блок
  // Переменная: настроенное хранилище
  const configuredStore = configureStore({
    // Поле: обработчики изменения состояния
    reducer: { pricing: pricingReducer },
    // Поле: стартовые данные хранилища
    preloadedState: { pricing: initialPricingState(options.mode) },
    // Поле: обработка асинхронных действий
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({ thunk: { extraArgument: services } }),
    // Поле: подключение расширения Redux DevTools
    devTools:
      // Поле: подключение расширения Redux DevTools
      import.meta.env.DEV || import.meta.env.VITE_REDUX_DEVTOOLS === 'true'
        // Поле: подключение расширения Redux DevTools
        ? { name: 'Методика ценообразования' }
        // Поле: подключение расширения Redux DevTools
        : false,
  }); // Завершаем текущий блок
  // Возвращаем результат текущей функции
  return Object.assign(configuredStore, {
    // Поле: получение текущего источника данных
    getGateway: () => services.gateway(configuredStore.getState().pricing),
  }); // Завершаем текущий блок
} // Завершаем текущий блок
// Переменная: хранилище Redux
export const store = createPricingStore({ mode: import.meta.env.VITE_DATA_MODE === 'demo' ? 'demo' : 'api' });
// Описываем допустимую структуру данных
export type AppStore = ReturnType<typeof createPricingStore>;
// Описываем допустимую структуру данных
export type RootState = ReturnType<AppStore['getState']>;
// Описываем допустимую структуру данных
export type AppDispatch = AppStore['dispatch'];
