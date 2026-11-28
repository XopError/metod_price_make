import {describe, expect, it, vi} from 'vitest';
import {createPricingStore} from '../src/store';
import {createClient, createDeal, deleteDeal, filtersChanged, loadPricing, modeChanged, scopeChanged, updateDeal} from '../src/store/pricingSlice';
import {DemoGateway} from '../src/data/gateway';
import fixture from '../src/data/fixture.json';
import type {DealCreate, PricingGateway} from '../src/domain/contracts';
import {message} from '../src/domain/validation';

const scope = {productKey: 'service-package-a', termMonths: 12, currency: 'RUB'} as const;
const input: DealCreate = {...scope, clientId: fixture.clients[0].id, priceMinor: 1550030,
  outcome: 'purchase', occurredOn: '2026-09-01'};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return {promise, resolve};
}

describe('pricing Redux store', () => {
  it('enables DevTools for the local production build flag and supports disabling it', async () => {
    const toolkit = await import('@reduxjs/toolkit');
    const configure = vi.fn(toolkit.configureStore);
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_REDUX_DEVTOOLS', 'true');
    vi.resetModules();
    vi.doMock('@reduxjs/toolkit', () => ({...toolkit, configureStore: configure}));
    try {
      const {createPricingStore: createFreshStore} = await import('../src/store');
      createFreshStore();
      expect(configure).toHaveBeenLastCalledWith(expect.objectContaining({
        devTools: {name: 'Методика ценообразования'},
      }));
      vi.stubEnv('VITE_REDUX_DEVTOOLS', 'false');
      createFreshStore();
      expect(configure).toHaveBeenLastCalledWith(expect.objectContaining({devTools: false}));
    } finally {
      vi.doUnmock('@reduxjs/toolkit');
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it('refreshes deals and all metrics after creating, editing and deleting', async () => {
    const store = createPricingStore({mode: 'demo'});
    await store.dispatch(loadPricing()).unwrap();
    const original = store.getState().pricing.data!.analysis.summary;
    const client = await store.dispatch(createClient('Клиент Redux')).unwrap();
    expect(store.getState().pricing.data!.clients.some(row => row.id === client.id)).toBe(true);
    const dealInput = {...input, clientId: client.id};
    await store.dispatch(createDeal({input: dealInput, key: 'redux-crud'})).unwrap();
    expect(store.getState().pricing.data!.analysis.summary.dealsCount).toBe(original.dealsCount + 1);
    const created = (await store.getGateway().listDeals({...scope, search: client.displayName})).items[0];
    await store.dispatch(updateDeal({deal: created, input: {...dealInput, outcome: 'refusal'}})).unwrap();
    expect(store.getState().pricing.data!.analysis.summary.refusalsCount).toBe(original.refusalsCount + 1);
    await store.dispatch(deleteDeal({...created, version: 2})).unwrap();
    expect(store.getState().pricing.data!.analysis.summary).toEqual(original);
  });

  it('combines and resets filters, and clears them when the scope changes', async () => {
    const store = createPricingStore({mode: 'demo'});
    store.dispatch(filtersChanged({outcome: 'refusal', priceFromMinor: 1000000}));
    await store.dispatch(loadPricing()).unwrap();
    expect(store.getState().pricing.data!.deals.items.every(row =>
      row.outcome === 'refusal' && row.priceMinor >= 1000000)).toBe(true);
    store.dispatch(filtersChanged({}));
    await store.dispatch(loadPricing()).unwrap();
    expect(store.getState().pricing.data!.deals.total).toBe(24);
    store.dispatch(filtersChanged({search: 'Клиент'}));
    store.dispatch(scopeChanged({...scope, productKey: 'service-package-b'}));
    expect(store.getState().pricing.filters).toEqual({});
  });

  it('discards an older response and an invalidated selection response', async () => {
    const gateway = new DemoGateway();
    const first = await gateway.getDashboard(scope);
    const delayed = deferred<typeof first>();
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(delayed.promise);
    const store = createPricingStore({gatewayFactory: () => gateway});
    const oldRequest = store.dispatch(loadPricing());
    store.dispatch(scopeChanged({...scope, productKey: 'service-package-b'}));
    await store.dispatch(loadPricing()).unwrap();
    delayed.resolve(first);
    await oldRequest;
    expect(store.getState().pricing.data!.analysis.scope.productKey).toBe('service-package-b');

    const pending = deferred<typeof first>();
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(pending.promise);
    const invalidated = store.dispatch(loadPricing());
    store.dispatch(filtersChanged({outcome: 'purchase'}));
    pending.resolve(first);
    await invalidated;
    expect(store.getState().pricing.data).toBeNull();
  });

  it('retries mixed revisions and reports actionable load and mutation errors', async () => {
    const gateway = new DemoGateway();
    const original = await gateway.listProducts();
    const products = vi.spyOn(gateway, 'listProducts').mockResolvedValueOnce({...original, dataRevision: -1});
    const store = createPricingStore({gatewayFactory: () => gateway});
    await store.dispatch(loadPricing()).unwrap();
    expect(products).toHaveBeenCalledTimes(2);
    vi.spyOn(gateway, 'getDashboard').mockRejectedValueOnce(new Error('Сеть недоступна'));
    await store.dispatch(loadPricing());
    expect(store.getState().pricing.error).toBe('Сеть недоступна');
    const rejected = await store.dispatch(createDeal({input: {...input, priceMinor: 0}, key: 'invalid'}));
    expect(createDeal.rejected.match(rejected)).toBe(true);
    if (createDeal.rejected.match(rejected)) expect(message(rejected.payload)).toBe('Некорректная цена');
    await store.dispatch(loadPricing()).unwrap();
    expect(store.getState().pricing.error).toBe('');
  });

  it('isolates a mutation finishing after a mode switch and resets demo sessions', async () => {
    const gateway = new DemoGateway();
    const result = await gateway.createClient({displayName: 'Отложенный клиент'});
    const pending = deferred<typeof result>();
    vi.spyOn(gateway, 'createClient').mockReturnValueOnce(pending.promise);
    const factory = vi.fn((mode: string): PricingGateway => mode === 'demo' ? gateway : new DemoGateway());
    const store = createPricingStore({mode: 'demo', gatewayFactory: factory});
    const mutation = store.dispatch(createClient('Отложенный клиент'));
    store.dispatch(modeChanged('api'));
    await store.dispatch(loadPricing()).unwrap();
    const before = store.getState().pricing.data;
    pending.resolve(result);
    await mutation.unwrap();
    expect(store.getState().pricing.data).toBe(before);
    store.dispatch(modeChanged('demo'));
    store.getGateway();
    expect(factory.mock.calls.map(call => call[0])).toEqual(['demo', 'api', 'demo']);
  });

  it('loads all client pages and suppresses overlapping background polls', async () => {
    const gateway = new DemoGateway();
    for (let index = 0; index < 100; index++) await gateway.createClient({displayName: 'Пагинация ' + index});
    const dashboard = await gateway.getDashboard(scope);
    const pending = deferred<typeof dashboard>();
    vi.spyOn(gateway, 'getDashboard').mockReturnValueOnce(pending.promise);
    const store = createPricingStore({mode: 'demo', gatewayFactory: () => gateway});
    const request = store.dispatch(loadPricing());
    const skipped = await store.dispatch(loadPricing({background: true}));
    expect(loadPricing.rejected.match(skipped) && skipped.meta.condition).toBe(true);
    pending.resolve(dashboard);
    await request.unwrap();
    expect(store.getState().pricing.data!.clients).toHaveLength(104);
    expect(JSON.parse(JSON.stringify(store.getState()))).toEqual(store.getState());
  });
});
