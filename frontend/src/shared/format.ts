// Показываем копейки в формате рублей
export function money(value: number | null) {
  // Для отсутствующего показателя выводим понятный текст вместо числа
  if (value === null) return 'Нет данных';
  // Переменная: форматирование значения
  const format = new Intl.NumberFormat('ru-RU', {
    // Поле: формат валюты или процента
    style: 'currency',
    // Поле: валюта
    currency: 'RUB',
    // Поле: максимум знаков после запятой
    maximumFractionDigits: 2,
  }); // Завершаем текущий блок
  // Возвращаем результат текущей функции
  return format.format(value / 100);
} // Завершаем текущий блок

// Показываем долю в процентах
export function percent(value: number | null) {
  // Для отсутствующего показателя выводим понятный текст вместо числа
  if (value === null) return 'Нет данных';
  // Переменная: форматирование значения
  const format = new Intl.NumberFormat('ru-RU', {
    // Поле: формат валюты или процента
    style: 'percent',
    // Поле: максимум знаков после запятой
    maximumFractionDigits: 1,
  }); // Завершаем текущий блок
  // Возвращаем результат текущей функции
  return format.format(value);
} // Завершаем текущий блок
