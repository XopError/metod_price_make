// Подключаем node:fs
import { readFileSync } from 'node:fs';
// Подключаем analytics
import { analyze } from '../src/domain/analytics';
// Подключаем типы и названия сущностей проекта
import type { Deal, Scope } from '../src/domain/contracts';
// Переменная: cases
const cases = JSON.parse(
  // Продолжаем вычисление: cases
  readFileSync(process.argv[2] || new URL('./parity-cases.json', import.meta.url), 'utf8'),
// Продолжаем вычисление: cases
) as { deals: Deal[]; scope: Scope; expected: object }[];
// Обрабатываем записи последовательно
for (const [index, item] of cases.entries()) {
  // Переменная: actual
  const actual = analyze(
    // Продолжаем вычисление: actual
    item.deals,
    // Продолжаем вычисление: actual
    item.scope,
    // Продолжаем вычисление: actual
    1,
    // Продолжаем вычисление: actual
    '73000000-0000-4000-8000-000000000001',
    // Продолжаем вычисление: actual
    '2026-10-17T00:00:00Z',
  // Завершаем вызов или выражение
  );
  // Проверяем условие перед следующим действием
  if (JSON.stringify(actual) !== JSON.stringify(item.expected)) {
    // Переменная: canonical
    const canonical = (value: unknown): string =>
      // Продолжаем вычисление: canonical
      value && typeof value === 'object'
        // Продолжаем вычисление: canonical
        ? Array.isArray(value)
          // Продолжаем вычисление: canonical
          ? `[${value.map(canonical).join(',')}]`
          // Продолжаем вычисление: canonical
          : `{${Object.entries(value)
              // Продолжаем вычисление: canonical
              .sort(([a], [b]) => a.localeCompare(b))
              // Продолжаем вычисление: canonical
              .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v))
              // Продолжаем вычисление: canonical
              .join(',')}}`
        // Продолжаем вычисление: canonical
        : JSON.stringify(value);
    // Проверяем условие перед следующим действием
    if (canonical(actual) !== canonical(item.expected))
      // Прерываем операцию с понятной ошибкой
      throw Error(
        // Используем результат выражения
        `Parity failed for case ${index}:\n${JSON.stringify(actual)}\n${JSON.stringify(item.expected)}`,
      // Завершаем вызов или выражение
      );
  // Завершаем текущий блок
  }
// Завершаем текущий блок
}
// Используем console
console.log(`${cases.length} Python/TypeScript parity cases passed`);
