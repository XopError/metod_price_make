// Подключаем типы и названия сущностей проекта
import type {DealCreate, Scope} from './contracts';

// Сообщаем об ошибке входных данных
export function invalid(message: string, path = ''): never {
  // Переменная: ошибки отдельных полей
  const fields = [];
  // Проверяем условие перед следующим действием
  if (path) {
    // Добавляем запись в результат
    fields.push({path, code: 'VALIDATION_ERROR', message});
  // Завершаем текущий блок
  }
  // Прерываем операцию с понятной ошибкой
  throw {error: {code: 'VALIDATION_ERROR', message, fields, requestId: crypto.randomUUID()}};
// Завершаем текущий блок
}

// Переводим введённую цену в целые копейки
export function moneyInput(text: string): number {
  // Переменная: значение
  const value = text.trim().replace(',', '.');
  // Проверяем условие перед следующим действием
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    // Сообщаем об ошибке входных данных
    invalid('Укажите цену в рублях, не более двух знаков после запятой', 'priceMinor');
  // Завершаем текущий блок
  }
  // Переменная: целая часть цены
  const [whole, fraction = ''] = value.split('.');
  // Переменная: цена в целых копейках
  const minor = Number(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0')));
  // Проверяем условие перед следующим действием
  if (!Number.isSafeInteger(minor) || minor < 1 || minor > 1000000000000) {
    // Сообщаем об ошибке входных данных
    invalid('Цена должна быть больше нуля и не больше 10 млрд рублей', 'priceMinor');
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return minor;
// Завершаем текущий блок
}

// Определяем дату по Москве
export function businessDate() {
  // Переменная: форматирование значения
  const format = new Intl.DateTimeFormat('sv-SE', {
    // Поле: часовой пояс
    timeZone: 'Europe/Moscow',
    // Поле: формат года
    year: 'numeric',
    // Поле: формат месяца
    month: '2-digit',
    // Поле: формат дня
    day: '2-digit',
  // Завершаем текущий блок
  });
  // Возвращаем результат текущей функции
  return format.format(new Date());
// Завершаем текущий блок
}

// Проверяем существование даты
export function validDate(text: string) {
  // Проверяем условие перед следующим действием
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  // Проверяем условие перед следующим действием
  if (Number.isNaN(Date.parse(text))) return false;
  // Возвращаем результат текущей функции
  return new Date(text).toISOString().slice(0, 10) === text;
// Завершаем текущий блок
}

// Проверяем параметры выборки
export function validateScope(scope: Scope) {
  // Переменная: корректность срока
  const validTerm = Number.isInteger(scope.termMonths) && scope.termMonths >= 1 && scope.termMonths <= 120;
  // Проверяем условие перед следующим действием
  if (!scope.productKey || scope.currency !== 'RUB' || !validTerm) {
    // Сообщаем об ошибке входных данных
    invalid('Выберите пакет и срок от 1 до 120 месяцев');
  // Завершаем текущий блок
  }
  // Проверяем условие перед следующим действием
  if (scope.dateFrom && !validDate(scope.dateFrom)) invalid('Проверьте период анализа');
  // Проверяем условие перед следующим действием
  if (scope.dateTo && !validDate(scope.dateTo)) invalid('Проверьте период анализа');
  // Проверяем условие перед следующим действием
  if (scope.dateFrom && scope.dateTo && scope.dateFrom > scope.dateTo) invalid('Проверьте период анализа');
// Завершаем текущий блок
}

// Проверяем поля сделки
export function validateDeal(input: DealCreate) {
  // Проверяем параметры выборки
  validateScope(input);
  // Проверяем корректность цены или её границ
  if (!Number.isSafeInteger(input.priceMinor) || input.priceMinor < 1 || input.priceMinor > 1000000000000) {
    // Сообщаем об ошибке входных данных
    invalid('Некорректная цена', 'priceMinor');
  // Завершаем текущий блок
  }
  // Проверяем условие перед следующим действием
  if (input.outcome !== 'purchase' && input.outcome !== 'refusal') {
    // Сообщаем об ошибке входных данных
    invalid('Выберите результат', 'outcome');
  // Завершаем текущий блок
  }
  // Проверяем условие перед следующим действием
  if (!validDate(input.occurredOn) || input.occurredOn > businessDate()) {
    // Сообщаем об ошибке входных данных
    invalid('Укажите корректную дату не позже сегодняшней', 'occurredOn');
  // Завершаем текущий блок
  }
  // Переменная: длина комментария
  const commentLength = input.comment?.trim().length ?? 0;
  // Проверяем условие перед следующим действием
  if (commentLength > 1000) invalid('Комментарий — до 1000 символов', 'comment');
// Завершаем текущий блок
}

// Получаем текст ошибки для пользователя
export function message(error: unknown): string {
  // Проверяем условие перед следующим действием
  if (typeof error === 'string') return error;
  // Переменная: ошибка, полученная от API
  const apiError = error as {error?: {message?: string}} | null;
  // Проверяем условие перед следующим действием
  if (apiError?.error?.message) return apiError.error.message;
  // Проверяем условие перед следующим действием
  if (error instanceof Error) return error.message;
  // Возвращаем результат текущей функции
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
// Завершаем текущий блок
}
