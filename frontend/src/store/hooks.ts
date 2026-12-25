// Подключаем связь React с Redux
import { useDispatch, useSelector, useStore } from 'react-redux';
// Подключаем index
import type { AppDispatch, AppStore, RootState } from './index';
// Получаем отправку действий Redux
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
// Читаем общее состояние Redux
export const useAppSelector = useSelector.withTypes<RootState>();
// Переменная: useAppStore
export const useAppStore = useStore.withTypes<AppStore>();
