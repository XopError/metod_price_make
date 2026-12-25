// Подключаем инструменты автоматических проверок
import { describe, it, expect } from 'vitest';
// Подключаем готовые данные для примера
import fixture from '../src/data/fixture.json';
// Подключаем analytics
import { analyze } from '../src/domain/analytics';
// Подключаем источники серверных и демоданных
import { DemoGateway } from '../src/data/gateway';
// Подключаем проверки ввода и сообщения ошибок
import { moneyInput } from '../src/domain/validation';
// Подключаем segmentation
import { segmentClients } from '../src/domain/segmentation';
// Подключаем типы и названия сущностей проекта
import type { Deal, DealCreate, Scope } from '../src/domain/contracts';
// Переменная: пакет, срок и период выборки
const scope: Scope = { productKey: 'service-package-a', termMonths: 12, currency: 'RUB' };
// Группируем проверки поведения
describe('pricing contracts', () => {
  // Проверяем описанный сценарий
  it('preserves totals, unique clients and exact bin membership', () => {
    // Переменная: полученный результат
    const result = analyze(fixture.deals as Deal[], scope, 1);
    // Проверяем ожидаемый результат
    expect(result.priceBins.reduce((n, b) => n + b.dealsCount, 0)).toBe(fixture.deals.length);
    // Проверяем ожидаемый результат
    expect(result.segmentSummary.reduce((n, b) => n + b.clientsCount, 0)).toBe(4);
    // Проверяем ожидаемый результат
    expect(result.segments.map((s) => s.code)).toEqual(['high', 'medium', 'low', 'insufficient_data']);
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('handles empty and one-price samples', () => {
    // Проверяем ожидаемый результат
    expect(analyze([], scope, 0).summary.purchaseRate).toBeNull();
    // Переменная: same
    const same = analyze(fixture.deals.map((d) => ({ ...d, priceMinor: 100 })) as Deal[], scope, 1);
    // Проверяем ожидаемый результат
    expect(same.priceBins).toHaveLength(1);
    // Проверяем ожидаемый результат
    expect(same.segments[0].reason).toBe('single_price');
  }); // Завершаем текущий блок
  // Используем it
  it.each([
    // Используем результат выражения
    [6, 'low'],
    // Используем результат выражения
    [5, 'medium'],
    // Используем результат выражения
    [3, 'high'],
  // Сравниваем значения для текущего условия
  ])('classifies exact rational thresholds with %i top purchases', (purchases, code) => {
    // Переменная: предложения по низкой цене
    const bottom = Array.from(
        // Продолжаем вычисление: предложения по низкой цене
        { length: 10 },
        // Продолжаем вычисление: предложения по низкой цене
        (_, i) =>
          // Продолжаем вычисление: предложения по низкой цене
          ({
            // Добавляем ранее подготовленные поля
            ...fixture.deals[0],
            // Поле: идентификатор записи
            id: `b${i}`,
            // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
            priceMinor: 100,
            // Поле: покупка или отказ
            outcome: i < 6 ? 'purchase' : 'refusal',
          // Продолжаем вычисление: предложения по низкой цене
          }) as Deal,
      // Завершаем вызов или выражение
      ),
      // Обновляем значение: предложения по высокой цене
      top = Array.from(
        // Продолжаем вычисление: предложения по высокой цене
        { length: 10 },
        // Продолжаем вычисление: предложения по высокой цене
        (_, i) =>
          // Продолжаем вычисление: предложения по высокой цене
          ({
            // Добавляем ранее подготовленные поля
            ...fixture.deals[0],
            // Поле: идентификатор записи
            id: `t${i}`,
            // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
            priceMinor: 400,
            // Поле: покупка или отказ
            outcome: i < Number(purchases) ? 'purchase' : 'refusal',
          // Продолжаем вычисление: предложения по высокой цене
          }) as Deal,
      ); // Завершаем вызов или выражение
    // Проверяем ожидаемый результат
    expect(segmentClients([...bottom, ...top])[0].code).toBe(code);
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('parses decimal currency without float errors', () => {
    // Проверяем ожидаемый результат
    expect(moneyInput('0,29')).toBe(29);
    // Проверяем ожидаемый результат
    expect(() => moneyInput('0')).toThrow();
    // Проверяем ожидаемый результат
    expect(() => moneyInput('1.001')).toThrow();
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('writes once after a retry and updates analytics revision', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway(),
      // Ждём завершения операции
      before = await gateway.getAnalytics(scope),
      // Продолжаем вычисление: тело запроса
      body: DealCreate = {
        // Добавляем ранее подготовленные поля
        ...scope,
        // Поле: идентификатор клиента
        clientId: fixture.clients[0].id,
        // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
        priceMinor: 1500000,
        // Поле: покупка или отказ
        outcome: 'purchase',
        // Поле: дата сделки
        occurredOn: '2026-09-01',
      }; // Завершаем текущий блок
    // Переменная: a
    const a = await gateway.createDeal(body, 'one');
    // Проверяем ожидаемый результат
    expect(await gateway.createDeal(body, 'one')).toEqual(a);
    // Ждём завершения операции
    await expect(gateway.createDeal({ ...body, priceMinor: 2000000 }, 'one')).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'IDEMPOTENCY_CONFLICT' },
    }); // Завершаем текущий блок
    // Проверяем ожидаемый результат
    expect((await gateway.getAnalytics(scope)).summary.dealsCount).toBe(before.summary.dealsCount + 1);
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('filters with AND and rejects reversed price bounds', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Переменная: выбранные записи
    const rows = await gateway.listDeals({
      // Добавляем ранее подготовленные поля
      ...scope,
      // Поле: поиск по имени клиента
      search: 'Север',
      // Поле: покупка или отказ
      outcome: 'refusal',
      // Поле: минимальная цена в копейках
      priceFromMinor: 4000000,
      // Поле: размер страницы
      limit: 1,
    }); // Завершаем текущий блок
    // Проверяем ожидаемый результат
    expect(rows.total).toBe(2);
    // Проверяем ожидаемый результат
    expect(rows.items).toHaveLength(1);
    // Ждём завершения операции
    await expect(gateway.listDeals({ ...scope, priceFromMinor: 2, priceToMinor: 1 })).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'VALIDATION_ERROR' },
    }); // Завершаем текущий блок
  }); // Завершаем текущий блок
}); // Завершаем текущий блок
