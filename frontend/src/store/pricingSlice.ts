import {createAsyncThunk, createSlice, type PayloadAction} from '@reduxjs/toolkit';
import type {Analysis, Client, Deal, DealCreate, DealQuery, Page, PricingGateway, Product, Scope} from '../domain/contracts';
import {message} from '../domain/validation';

export type DataMode = 'demo' | 'api';
export type Filters = Pick<DealQuery, 'search' | 'outcome' | 'segmentCode' | 'priceFromMinor' | 'priceToMinor' | 'offset' | 'sortBy' | 'direction'>;
export type PricingData = {analysis: Analysis; clients: Client[]; products: Product[]; deals: Page<Deal>};
export type PricingState = {
  mode: DataMode;
  generation: number;
  scope: Scope;
  filters: Filters;
  data: PricingData | null;
  loading: boolean;
  error: string;
  requestId: string | null;
};
export type PricingRoot = {pricing: PricingState};
export type PricingServices = {gateway: (state: PricingState) => PricingGateway};

export function initialPricingState(mode: DataMode = 'api'): PricingState {
  return {
    mode, generation: 0,
    scope: {productKey: 'service-package-a', termMonths: 12, currency: 'RUB'},
    filters: {}, data: null, loading: true, error: '', requestId: null,
  };
}

const pricingThunk = createAsyncThunk.withTypes<{
  state: PricingRoot;
  extra: PricingServices;
  rejectValue: string;
}>();

export const loadPricing = pricingThunk<PricingData, {background?: boolean} | undefined>(
  'pricing/load',
  async (_, {getState, extra, rejectWithValue}) => {
    const state = getState().pricing;
    const gateway = extra.gateway(state);
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const [dashboard, products, deals, firstClients] = await Promise.all([
          gateway.getDashboard(state.scope), gateway.listProducts(),
          gateway.listDeals({...state.scope, ...state.filters, limit: 10}),
          gateway.listClients({limit: 100}),
        ]);
        const clients = [...firstClients.items];
        const revisions = [products.dataRevision, deals.dataRevision, firstClients.dataRevision,
          dashboard.analysis.dataRevision, dashboard.dataRevision];
        for (let offset = 100; offset < firstClients.total; offset += 100) {
          const page = await gateway.listClients({offset, limit: 100});
          clients.push(...page.items);
          revisions.push(page.dataRevision);
        }
        if (revisions.every(revision => revision === dashboard.dataRevision)) {
          return {analysis: dashboard.analysis, products: products.items, clients, deals};
        }
      }
      return rejectWithValue('Данные меняются. Обновите страницу ещё раз.');
    } catch (error) {
      return rejectWithValue(message(error));
    }
  },
  {condition: (options, {getState}) => !(options?.background && getState().pricing.requestId)},
);

export const createClient = pricingThunk<Client, string>(
  'pricing/createClient',
  async (name, {getState, extra, dispatch, rejectWithValue}) => {
    const state = getState().pricing;
    try {
      const result = await extra.gateway(state).createClient({displayName: name});
      if (getState().pricing.generation === state.generation) await dispatch(loadPricing());
      return result.client;
    } catch (error) {
      return rejectWithValue(message(error));
    }
  },
);

export const createDeal = pricingThunk<void, {input: DealCreate; key: string}>(
  'pricing/createDeal',
  async ({input, key}, {getState, extra, dispatch, rejectWithValue}) => {
    const state = getState().pricing;
    try {
      await extra.gateway(state).createDeal(input, key);
      if (getState().pricing.generation === state.generation) await dispatch(loadPricing());
    } catch (error) {
      return rejectWithValue(message(error));
    }
  },
);

export const updateDeal = pricingThunk<void, {deal: Deal; input: DealCreate}>(
  'pricing/updateDeal',
  async ({deal, input}, {getState, extra, dispatch, rejectWithValue}) => {
    const state = getState().pricing;
    try {
      await extra.gateway(state).updateDeal(deal.id, input, deal.version ?? 1);
      if (getState().pricing.generation === state.generation) await dispatch(loadPricing());
    } catch (error) {
      return rejectWithValue(message(error));
    }
  },
);

export const deleteDeal = pricingThunk<void, Deal>(
  'pricing/deleteDeal',
  async (deal, {getState, extra, dispatch, rejectWithValue}) => {
    const state = getState().pricing;
    try {
      await extra.gateway(state).deleteDeal(deal.id, deal.version ?? 1);
      if (getState().pricing.generation === state.generation) await dispatch(loadPricing());
    } catch (error) {
      return rejectWithValue(message(error));
    }
  },
);

function invalidateSelection(state: PricingState) {
  state.requestId = null;
  state.data = null;
  state.error = '';
  state.loading = true;
}

const pricingSlice = createSlice({
  name: 'pricing',
  initialState: initialPricingState(),
  reducers: {
    modeChanged(state, action: PayloadAction<DataMode>) {
      if (state.mode === action.payload) return;
      state.mode = action.payload;
      state.generation++;
      invalidateSelection(state);
    },
    scopeChanged(state, action: PayloadAction<Scope>) {
      state.scope = action.payload;
      state.filters = {};
      invalidateSelection(state);
    },
    filtersChanged(state, action: PayloadAction<Filters>) {
      state.filters = action.payload;
      invalidateSelection(state);
    },
  },
  extraReducers: builder => {
    builder.addCase(loadPricing.pending, (state, action) => {
      state.requestId = action.meta.requestId;
      state.error = '';
      if (!action.meta.arg?.background) {
        state.loading = true;
        state.data = null;
      }
    });
    builder.addCase(loadPricing.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.data = action.payload;
      state.loading = false;
      state.requestId = null;
    });
    builder.addCase(loadPricing.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.error = action.payload ?? 'Не удалось загрузить данные';
      state.loading = false;
      state.requestId = null;
    });
  },
});

export const {modeChanged, scopeChanged, filtersChanged} = pricingSlice.actions;
export const selectPricing = (state: PricingRoot) => state.pricing;
export default pricingSlice.reducer;
