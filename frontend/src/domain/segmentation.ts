// Подключаем типы и названия сущностей проекта
import { type ClientSegment, type Deal, type Parameters, parameters } from './contracts';
// Определяем ценовой диапазон предложения
export function binIndex(price: number, low: number, high: number): 0 | 1 | 2 {
  // Проверяем условие перед следующим действием
  if (low === high) {
    // Возвращаем результат текущей функции
    return 0;
  // Завершаем текущий блок
  }
  // Переменная: номер элемента
  const index = Math.floor((3 * (price - low)) / (high - low));
  // Возвращаем результат текущей функции
  return Math.min(2, index) as 0 | 1 | 2;
// Завершаем текущий блок
}
// Определяем чувствительность каждого клиента
export function segmentClients(deals: Deal[], settings: Parameters = parameters): ClientSegment[] {
  // Проверяем условие перед следующим действием
  if (deals.length === 0) {
    // Возвращаем пустой список
    return [];
  // Завершаем текущий блок
  }
  // Переменная: минимальная цена
  const low = deals.reduce((minimum, deal) => Math.min(minimum, deal.priceMinor), Infinity);
  // Переменная: максимальная цена
  const high = deals.reduce((maximum, deal) => Math.max(maximum, deal.priceMinor), -Infinity);
  // Переменная: сделки, сгруппированные по клиенту
  const grouped = new Map<string, Deal[]>();
  // Обрабатываем записи последовательно
  for (const deal of deals) {
    // Переменная: сделки одного клиента
    const clientDeals = grouped.get(deal.clientId) ?? [];
    // Добавляем запись в результат
    clientDeals.push(deal);
    // Сохраняем значение по ключу
    grouped.set(deal.clientId, clientDeals);
  // Завершаем текущий блок
  }
  // Переменная: полученный результат
  const result: ClientSegment[] = [];
  // Переменная: уникальные идентификаторы клиентов
  const clientIds = [...grouped.keys()].sort();
  // Обрабатываем записи последовательно
  for (const clientId of clientIds) {
    // Переменная: сделки одного клиента
    const clientDeals = grouped.get(clientId)!;
    // Переменная: предложения по низкой цене
    const bottom = clientDeals.filter((deal) => binIndex(deal.priceMinor, low, high) === 0);
    // Переменная: предложения по высокой цене
    const top = clientDeals.filter((deal) => binIndex(deal.priceMinor, low, high) === 2);
    // Переменная: причина классификации
    let reason: ClientSegment['reason'] = null;
    // Переменная: снижение вероятности покупки
    let score: number | null = null;
    // Переменная: код результата
    let code: ClientSegment['code'] = 'insufficient_data';
    // Проверяем условие перед следующим действием
    if (clientDeals.length < settings.minClientDeals) {
      // Обновляем значение: причина классификации
      reason = 'too_few_deals';
    // Проверяем следующий вариант
    } else if (low === high) {
      // Обновляем значение: причина классификации
      reason = 'single_price';
    // Проверяем следующий вариант
    } else if (Math.min(bottom.length, top.length) < settings.minExtremeBinDeals) {
      // Обновляем значение: причина классификации
      reason = 'too_few_extreme_bin_deals';
    // Обрабатываем оставшийся вариант
    } else {
      // Переменная: число покупок по низкой цене
      const bottomPurchases = BigInt(bottom.filter((deal) => deal.outcome === 'purchase').length);
      // Переменная: число покупок по высокой цене
      const topPurchases = BigInt(top.filter((deal) => deal.outcome === 'purchase').length);
      // Переменная: точная разность долей без деления
      const numerator = bottomPurchases * BigInt(top.length) - topPurchases * BigInt(bottom.length);
      // Переменная: общий знаменатель долей
      const denominator = BigInt(bottom.length) * BigInt(top.length);
      // Проверяем условие перед следующим действием
      if (numerator < 0n) {
        // Обновляем значение: причина классификации
        reason = 'non_monotonic';
      // Обрабатываем оставшийся вариант
      } else {
        // Проверяем условие перед следующим действием
        if (numerator * 10n >= denominator * 3n) {
          // Обновляем значение: код результата
          code = 'high';
        // Проверяем следующий вариант
        } else if (numerator * 10n >= denominator) {
          // Обновляем значение: код результата
          code = 'medium';
        // Обрабатываем оставшийся вариант
        } else {
          // Обновляем значение: код результата
          code = 'low';
        // Завершаем текущий блок
        }
        // Округляем снижение вероятности до шести знаков
        score = Math.round((Number(numerator) / Number(denominator)) * 1000000) / 1000000;
      // Завершаем текущий блок
      }
    // Завершаем текущий блок
    }
    // Добавляем запись в результат
    result.push({ clientId, code, score, reason, dealsCount: clientDeals.length });
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return result;
// Завершаем текущий блок
}
