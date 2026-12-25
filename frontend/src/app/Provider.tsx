// Подключаем состояние, эффекты и типы React
import { useCallback, useEffect, type ReactNode } from 'react';
// Подключаем типы и названия сущностей проекта
import type { Deal, DealCreate, Scope } from '../domain/contracts';
// Подключаем типизированные хуки Redux
import { useAppDispatch, useAppSelector, useAppStore } from '../store/hooks';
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
  // Загружаем сделки и аналитику одной версии, чтобы показатели совпадали
  loadPricing,
  // Меняем источник данных
  modeChanged,
  // Меняем пакет, срок и период
  scopeChanged,
  // Подключаем selectPricing
  selectPricing,
  // Сохраняем изменения сделки
  updateDeal,
  // Подключаем тип режима Демо или Сервер
  type DataMode,
  // Подключаем тип фильтров таблицы
  type Filters,
// Завершаем список подключаемых имён
} from '../store/pricingSlice';
// Подключаем загрузку и автообновление данных
export function PricingProvider({ children }: { children: ReactNode }) {
  // Получаем отправку действий Redux
  const dispatch = useAppDispatch();
  // Читаем общее состояние Redux
  const { mode, scope, filters } = useAppSelector(selectPricing);
  // Запускаем действие при открытии компонента или изменении зависимостей
  useEffect(() => {
    // Отправляем HTTP-запрос
    const request = dispatch(loadPricing());
    // Задаём очистку при уходе со страницы
    return () => request.abort();
  // Используем результат выражения
  }, [dispatch, mode, scope, filters]);
  // Запускаем действие при открытии компонента или изменении зависимостей
  useEffect(() => {
    // Обновляем данные открытой страницы
    const update = () => {
      // Проверяем условие перед следующим действием
      if (!document.hidden) {
        // Передаём действие в Redux
        void dispatch(loadPricing({ background: true }));
      } // Завершаем текущий блок
    }; // Завершаем текущий блок
    // Проверяем обновления каждые десять секунд, пока страница открыта
    const timer = window.setInterval(update, 10000);
    // Обновляем данные, когда пользователь возвращается к окну браузера
    window.addEventListener('focus', update);
    // Задаём очистку при уходе со страницы
    return () => {
      // Останавливаем таймер
      window.clearInterval(timer);
      // Удаляем подписку на событие
      window.removeEventListener('focus', update);
    }; // Завершаем текущий блок
  // Используем результат выражения
  }, [dispatch]);
  // Возвращаем результат текущей функции
  return children;
} // Завершаем текущий блок
// Даём страницам доступ к общим данным и действиям Redux
export function usePricing() {
  // Читаем общее состояние Redux
  const state = useAppSelector(selectPricing);
  // Получаем отправку действий Redux
  const dispatch = useAppDispatch();
  // Переменная: хранилище Redux
  const store = useAppStore();
  // Переменная: повторная загрузка данных
  const refresh = useCallback(async () => {
    // После изменения загружаем свежие сделки и связанные показатели
    await dispatch(loadPricing());
  // Продолжаем вычисление: повторная загрузка данных
  }, [dispatch]);
  // Возвращаем результат текущей функции
  return {
    // Добавляем ранее подготовленные поля
    ...state,
    // Поле: объект доступа к данным
    gateway: store.getGateway(),
    // Поле: повторная загрузка данных
    refresh,
    // Поле: изменение: режим работы
    setMode: (mode: DataMode) => {
      // Передаём действие в Redux
      dispatch(modeChanged(mode));
    }, // Завершаем текущий блок
    // Поле: изменение: пакет, срок и период выборки
    setScope: (scope: Scope) => {
      // Передаём действие в Redux
      dispatch(scopeChanged(scope));
    }, // Завершаем текущий блок
    // Поле: изменение: применённые фильтры
    setFilters: (filters: Filters) => {
      // Передаём действие в Redux
      dispatch(filtersChanged(filters));
    }, // Завершаем текущий блок
    // Передаём действие в Redux
    createClient: (name: string) => dispatch(createClient(name)).unwrap(),
    // Передаём действие в Redux
    createDeal: (input: DealCreate, key: string) => dispatch(createDeal({ input, key })).unwrap(),
    // Передаём действие в Redux
    updateDeal: (deal: Deal, input: DealCreate) => dispatch(updateDeal({ deal, input })).unwrap(),
    // Передаём действие в Redux
    deleteDeal: (deal: Deal) => dispatch(deleteDeal(deal)).unwrap(),
  }; // Завершаем текущий блок
} // Завершаем текущий блок
