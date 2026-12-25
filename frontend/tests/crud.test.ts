// Подключаем инструменты автоматических проверок
import { describe, it, expect } from 'vitest';
// Подключаем готовые данные для примера
import fixture from '../src/data/fixture.json';
// Подключаем источники серверных и демоданных
import { DemoGateway } from '../src/data/gateway';
// Подключаем типы и названия сущностей проекта
import type { DealCreate, Scope } from '../src/domain/contracts';
// Переменная: пакет, срок и период выборки
const scope: Scope = { productKey: 'service-package-a', termMonths: 12, currency: 'RUB' };
// Переменная: входные данные
const input: DealCreate = {
  // Добавляем ранее подготовленные поля
  ...scope,
  // Поле: идентификатор клиента
  clientId: fixture.clients[0].id,
  // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
  priceMinor: 1550030,
  // Поле: покупка или отказ
  outcome: 'purchase',
  // Поле: дата сделки
  occurredOn: '2026-09-01',
}; // Завершаем текущий блок
// Группируем проверки поведения
describe('deal lifecycle', () => {
  // Проверяем описанный сценарий
  it('preserves source snapshots and original retry response after edit and delete', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway(),
      // Ждём завершения операции
      created = await gateway.createDeal(input, 'lifecycle');
    // Переменная: before
    const before = await gateway.getAnalytics(scope),
      // Ждём завершения операции
      sources = await gateway.analysisSources(before.id, { limit: 100 });
    // Переменная: edited
    const edited = await gateway.updateDeal(created.deal.id, { ...input, outcome: 'refusal' }, 1);
    // Проверяем ожидаемый результат
    expect(edited.deal.version).toBe(2);
    // Переменная: after
    const after = await gateway.getAnalytics(scope);
    // Проверяем ожидаемый результат
    expect(after.summary.purchasesCount).toBe(before.summary.purchasesCount - 1);
    // Проверяем ожидаемый результат
    expect(after.dataRevision).toBe(before.dataRevision + 1);
    // Проверяем ожидаемый результат
    expect(await gateway.analysisSources(before.id, { limit: 100 })).toEqual(sources);
    // Ждём завершения операции
    await gateway.deleteDeal(created.deal.id, 2);
    // Проверяем ожидаемый результат
    expect((await gateway.getAnalytics(scope)).summary.dealsCount).toBe(before.summary.dealsCount - 1);
    // Проверяем ожидаемый результат
    expect((await gateway.dealHistory(created.deal.id)).items.map((v) => v.action)).toEqual([
      // Передаём указанное текстовое значение
      'created',
      // Передаём указанное текстовое значение
      'updated',
      // Передаём указанное текстовое значение
      'deleted',
    // Завершаем список
    ]);
    // Проверяем ожидаемый результат
    expect(await gateway.createDeal(input, 'lifecycle')).toEqual(created);
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('rejects stale edits and invalid input without changing data', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway(),
      // Ждём завершения операции
      created = await gateway.createDeal(input, 'conflict');
    // Ждём завершения операции
    await gateway.updateDeal(created.deal.id, { ...input, priceMinor: 2000000 }, 1);
    // Переменная: before
    const before = await gateway.getAnalytics(scope);
    // Ждём завершения операции
    await expect(gateway.updateDeal(created.deal.id, input, 1)).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'VERSION_CONFLICT' },
    }); // Завершаем текущий блок
    // Ждём завершения операции
    await expect(gateway.deleteDeal(created.deal.id, 1)).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'VERSION_CONFLICT' },
    }); // Завершаем текущий блок
    // Ждём завершения операции
    await expect(gateway.updateDeal(created.deal.id, { ...input, priceMinor: 0 }, 2)).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'VALIDATION_ERROR' },
    }); // Завершаем текущий блок
    // Проверяем ожидаемый результат
    expect(await gateway.getAnalytics(scope)).toEqual(before);
  }); // Завершаем текущий блок
  // Проверяем описанный сценарий
  it('sorts before paging and combines segment, outcome, price and client filters', async () => {
    // Переменная: объект доступа к данным
    const gateway = new DemoGateway();
    // Переменная: all
    const all = await gateway.listDeals({ ...scope, sortBy: 'priceMinor', direction: 'asc', limit: 100 });
    // Проверяем ожидаемый результат
    expect(all.items.map((d) => d.priceMinor)).toEqual(
      // Преобразуем элементы списка
      all.items.map((d) => d.priceMinor).sort((a, b) => a - b),
    ); // Завершаем вызов или выражение
    // Переменная: номер страницы
    const page = await gateway.listDeals({
      // Добавляем ранее подготовленные поля
      ...scope,
      // Поле: поле сортировки
      sortBy: 'priceMinor',
      // Поле: направление сортировки
      direction: 'asc',
      // Поле: число пропускаемых записей
      offset: 10,
      // Поле: размер страницы
      limit: 10,
    }); // Завершаем текущий блок
    // Проверяем ожидаемый результат
    expect(page.items).toEqual(all.items.slice(10, 20));
    // Переменная: filtered
    const filtered = await gateway.listDeals({
      // Добавляем ранее подготовленные поля
      ...scope,
      // Поле: поиск по имени клиента
      search: 'север',
      // Поле: покупка или отказ
      outcome: 'refusal',
      // Поле: фильтр по сегменту
      segmentCode: 'high',
      // Поле: минимальная цена в копейках
      priceFromMinor: 4000000,
      // Поле: максимальная цена в копейках
      priceToMinor: 4000000,
    }); // Завершаем текущий блок
    // Проверяем ожидаемый результат
    expect(filtered.total).toBe(2);
    // Ждём завершения операции
    await expect(gateway.createClient({ displayName: ' КЛИЕНТ СЕВЕР ' })).rejects.toMatchObject({
      // Поле: сообщение об ошибке
      error: { code: 'DUPLICATE_CLIENT' },
    }); // Завершаем текущий блок
  }); // Завершаем текущий блок
}); // Завершаем текущий блок
