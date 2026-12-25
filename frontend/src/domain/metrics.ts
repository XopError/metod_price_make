// Подключаем типы и названия сущностей проекта
import type { Deal, Metrics } from './contracts';
// Считаем основные показатели
export function metrics(deals: Deal[]): Metrics {
  // Переменная: количество сделок
  const dealsCount = deals.length;
  // Переменная: количество покупок
  const purchasesCount = deals.filter((deal) => deal.outcome === 'purchase').length;
  // Переменная: количество отказов
  const refusalsCount = dealsCount - purchasesCount;
  // Переменная: уникальные идентификаторы клиентов
  const clientIds = new Set(deals.map((deal) => deal.clientId));
  // Переменная: сумма цен в целых копейках
  let priceSum = 0n;
  // Обрабатываем записи последовательно
  for (const deal of deals) {
    // Прибавляем цену сделки к общей сумме
    priceSum += BigInt(deal.priceMinor);
  // Завершаем текущий блок
  }
  // Переменная: доля покупок
  let purchaseRate: number | null = null;
  // Переменная: доля отказов
  let refusalRate: number | null = null;
  // Переменная: средняя цена в копейках
  let averagePriceMinor: number | null = null;
  // Проверяем условие перед следующим действием
  if (dealsCount > 0) {
    // Обновляем значение: доля покупок
    purchaseRate = Math.round((purchasesCount / dealsCount) * 1000000) / 1000000;
    // Обновляем значение: доля отказов
    refusalRate = Math.round((refusalsCount / dealsCount) * 1000000) / 1000000;
    // Переменная: количество записей
    const count = BigInt(dealsCount);
    // Обновляем значение: средняя цена в копейках
    averagePriceMinor = Number((priceSum * 2n + count) / (count * 2n));
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return {
    // Поле: количество клиентов
    clientsCount: clientIds.size,
    // Поле: количество сделок
    dealsCount,
    // Поле: количество покупок
    purchasesCount,
    // Поле: количество отказов
    refusalsCount,
    // Поле: доля покупок
    purchaseRate,
    // Поле: доля отказов
    refusalRate,
    // Поле: средняя цена в копейках
    averagePriceMinor,
  // Завершаем текущий блок
  };
// Завершаем текущий блок
}
