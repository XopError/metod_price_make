// Подключаем типы и названия сущностей проекта
import {
  // Подключаем тип результата анализа
  type Analysis,
  // Подключаем тип параметров сравнения
  type CompareOptions,
  // Подключаем тип строки сравнения
  type ComparisonRow,
  // Подключаем тип сделки
  type Deal,
  // Подключаем PriceBin
  type PriceBin,
  // Подключаем тип параметров выборки
  type Scope,
  // Подключаем пороговые значения методики
  parameters,
  // Подключаем коды сегментов
  segmentCodes,
// Завершаем список подключаемых имён
} from './contracts';
// Подключаем segmentation
import { binIndex, segmentClients } from './segmentation';
// Считаем основные показатели
import { metrics } from './metrics';
// Повторно экспортируем доступную функцию
export { metrics } from './metrics';
// Разделяем предложения по диапазонам цены
export function priceRanges(deals: Deal[], bounds?: [number, number]): PriceBin[] {
  // Проверяем условие перед следующим действием
  if (deals.length === 0 && !bounds) {
    // Возвращаем пустой список
    return [];
  // Завершаем текущий блок
  }
  // Переменная: минимальная цена
  const low = bounds?.[0] ?? deals.reduce((minimum, deal) => Math.min(minimum, deal.priceMinor), Infinity);
  // Переменная: максимальная цена
  const high = bounds?.[1] ?? deals.reduce((maximum, deal) => Math.max(maximum, deal.priceMinor), -Infinity);
  // Переменная: количество записей
  const count = low === high ? 1 : 3;
  // Переменная: результирующие диапазоны
  const ranges: PriceBin[] = [];
  // Обрабатываем записи последовательно
  for (let index = 0; index < count; index++) {
    // Переменная: сделки одного диапазона
    const rangeDeals = deals.filter((deal) => binIndex(deal.priceMinor, low, high) === index);
    // Добавляем запись в результат
    ranges.push({
      // Поле: номер элемента
      index: index as 0 | 1 | 2,
      // Поле: нижняя граница в копейках
      fromMinor: low + ((high - low) * index) / 3,
      // Поле: верхняя граница в копейках
      toMinor: low + ((high - low) * (index + 1)) / 3,
      // Поле: включение верхней границы
      upperInclusive: low === high || index === 2,
      // Добавляем ранее подготовленные поля
      ...metrics(rangeDeals),
    // Завершаем текущий блок
    });
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return ranges;
// Завершаем текущий блок
}
// Ищем первый диапазон роста отказов
function increase(bins: PriceBin[], byCount = false): number | null {
  // Обрабатываем записи последовательно
  for (let index = 1; index < bins.length; index++) {
    // Переменная: предыдущее значение
    const previous = bins[index - 1];
    // Переменная: текущее значение
    const current = bins[index];
    // Проверяем условие перед следующим действием
    if (previous.dealsCount < 2 || current.dealsCount < 2) {
      // Переходим к следующей записи
      continue;
    // Завершаем текущий блок
    }
    // Переменная: признак роста отказов
    let refusalsIncreased = current.refusalsCount > previous.refusalsCount;
    // Проверяем условие перед следующим действием
    if (!byCount) {
      // Обновляем значение: признак роста отказов
      refusalsIncreased =
        // Сравниваем значения для текущего условия
        current.refusalsCount * previous.dealsCount > previous.refusalsCount * current.dealsCount;
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (refusalsIncreased) {
      // Возвращаем результат текущей функции
      return current.fromMinor;
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  }
  // Пока ничего не выводим
  return null;
// Завершаем текущий блок
}
// Рассчитываем показатели для выбранных сделок
export function analyze(
  // Параметр: список сделок
  deals: Deal[],
  // Параметр: пакет, срок и период выборки
  scope: Scope,
  // Параметр: revision
  revision: number,
  // Обновляем значение: идентификатор записи
  id = crypto.randomUUID(),
  // Обновляем значение: время расчёта
  computedAt = new Date().toISOString(),
// Используем результат выражения
): Analysis {
  // Переменная: ценовые диапазоны
  const priceBins = priceRanges(deals);
  // Переменная: предупреждения расчёта
  const warnings: string[] = [];
  // Проверяем условие перед следующим действием
  if (deals.length === 0) {
    // Добавляем запись в результат
    warnings.push('NO_DATA');
  // Проверяем следующий вариант
  } else if (priceBins.length === 1) {
    // Добавляем запись в результат
    warnings.push('SINGLE_PRICE');
  // Завершаем текущий блок
  }
  // Переменная: граница роста доли отказов
  const refusalIncreaseFromMinor = increase(priceBins);
  // Проверяем условие перед следующим действием
  if (deals.length > 0 && refusalIncreaseFromMinor === null) {
    // Добавляем запись в результат
    warnings.push('NO_SUPPORTED_REFUSAL_INCREASE');
  // Завершаем текущий блок
  }
  // Переменная: границы цен
  let bounds: [number, number] | undefined;
  // Проверяем условие перед следующим действием
  if (deals.length > 0) {
    // Переменная: минимальная цена
    const low = deals.reduce((minimum, deal) => Math.min(minimum, deal.priceMinor), Infinity);
    // Переменная: максимальная цена
    const high = deals.reduce((maximum, deal) => Math.max(maximum, deal.priceMinor), -Infinity);
    // Обновляем значение: границы цен
    bounds = [low, high];
  // Завершаем текущий блок
  }
  // Переменная: сегменты клиентов
  const segments = segmentClients(deals).map((segment) => {
    // Переменная: сегменты клиентов
    const clientDeals = deals.filter((deal) => deal.clientId === segment.clientId);
    // Возвращаем результат текущей функции
    return {
      // Добавляем ранее подготовленные поля
      ...segment,
      // Поле: наблюдаемая вероятность покупки
      purchaseProbability: metrics(clientDeals).purchaseRate,
      // Поле: вероятности по диапазонам
      priceProbabilities: priceRanges(clientDeals, bounds),
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  });
  // Переменная: анализ отдельных групп
  const groupAnalyses = segmentCodes.map((code) => {
    // Переменная: анализ отдельных групп
    const clientIds = new Set(
      // Продолжаем вычисление: уникальные идентификаторы клиентов
      segments.filter((segment) => segment.code === code).map((segment) => segment.clientId),
    // Завершаем вызов или выражение
    );
    // Переменная: анализ отдельных групп
    const groupDeals = deals.filter((deal) => clientIds.has(deal.clientId));
    // Переменная: анализ отдельных групп
    const bins = priceRanges(groupDeals);
    // Возвращаем результат текущей функции
    return {
      // Поле: код результата
      code,
      // Поле: основные показатели
      summary: { code, ...metrics(groupDeals) },
      // Поле: ценовые диапазоны
      priceBins: bins,
      // Поле: граница роста доли отказов
      refusalIncreaseFromMinor: increase(bins),
      // Поле: граница роста числа отказов
      refusalCountIncreaseFromMinor: increase(bins, true),
    // Завершаем текущий блок
    };
  // Завершаем текущий блок
  });
  // Возвращаем результат текущей функции
  return {
    // Поле: идентификатор записи
    id,
    // Поле: пакет, срок и период выборки
    scope,
    // Поле: версия исходных данных
    dataRevision: revision,
    // Поле: версия методики
    methodVersion: 'empirical-v2',
    // Поле: время расчёта
    computedAt,
    // Поле: пороговые значения методики
    parameters: { ...parameters },
    // Поле: идентификаторы исходных сделок
    sourceDealIds: deals.map((deal) => deal.id).sort(),
    // Поле: основные показатели
    summary: metrics(deals),
    // Поле: ценовые диапазоны
    priceBins,
    // Поле: сегменты клиентов
    segments,
    // Поле: показатели сегментов
    segmentSummary: groupAnalyses.map((group) => group.summary),
    // Поле: анализ отдельных групп
    groupAnalyses,
    // Поле: граница роста доли отказов
    refusalIncreaseFromMinor,
    // Поле: граница роста числа отказов
    refusalCountIncreaseFromMinor: increase(priceBins, true),
    // Поле: предупреждения расчёта
    warnings,
  // Завершаем текущий блок
  };
// Завершаем текущий блок
}
// Сортируем сегменты и назначаем места
export function compare(analysis: Analysis, options: CompareOptions): ComparisonRow[] {
  // Переменная: значение
  const { sortBy, direction } = options;
  // Переменная: выбранные записи
  const rows: ComparisonRow[] = analysis.segmentSummary
    // Продолжаем вычисление: выбранные записи
    .filter((row) => options.segmentCodes.includes(row.code))
    // Продолжаем вычисление: выбранные записи
    .map((row) => ({ ...row, rank: null }));
  // Упорядочиваем строки по выбранному показателю
  rows.sort((first, second) => {
    // Переменная: первое сравниваемое значение
    const firstValue = first[sortBy];
    // Переменная: второе сравниваемое значение
    const secondValue = second[sortBy];
    // Переменная: порядок сегментов при равенстве
    const segmentOrder = segmentCodes.indexOf(first.code) - segmentCodes.indexOf(second.code);
    // Проверяем условие перед следующим действием
    if (firstValue === null && secondValue === null) {
      // Возвращаем результат текущей функции
      return segmentOrder;
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (firstValue === null) {
      // Возвращаем результат текущей функции
      return 1;
    // Завершаем текущий блок
    }
    // Проверяем условие перед следующим действием
    if (secondValue === null) {
      // Возвращаем результат текущей функции
      return -1;
    // Завершаем текущий блок
    }
    // Переменная: разница значений
    const difference = firstValue - secondValue;
    // Проверяем условие перед следующим действием
    if (difference === 0) {
      // Возвращаем результат текущей функции
      return segmentOrder;
    // Завершаем текущий блок
    }
    // Возвращаем результат текущей функции
    return direction === 'desc' ? -difference : difference;
  // Завершаем текущий блок
  });
  // Переменная: место в рейтинге
  let rank = 0;
  // Переменная: предыдущее значение
  let previous: number | null | undefined;
  // Обрабатываем записи последовательно
  for (const row of rows) {
    // Переменная: значение
    const value = row[sortBy];
    // Проверяем условие перед следующим действием
    if (value !== null && value !== previous) {
      // Переходим к следующему месту рейтинга
      rank++;
    // Завершаем текущий блок
    }
    // Назначаем место строки в рейтинге
    row.rank = value === null ? null : rank;
    // Обновляем значение: предыдущее значение
    previous = value;
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return rows;
// Завершаем текущий блок
}
