import {configureStore} from '@reduxjs/toolkit';
import {DemoGateway, HttpGateway} from '../data/gateway';
import type {PricingGateway} from '../domain/contracts';
import pricingReducer, {initialPricingState, type DataMode, type PricingServices} from './pricingSlice';

export function createPricingStore(options: {
  mode?: DataMode;
  gatewayFactory?: (mode: DataMode) => PricingGateway;
} = {}) {
  let generation = -1;
  let gateway: PricingGateway;
  const factory = options.gatewayFactory ?? (mode => mode === 'demo' ? new DemoGateway() : new HttpGateway());
  const services: PricingServices = {
    gateway(state) {
      if (generation !== state.generation) {
        gateway = factory(state.mode);
        generation = state.generation;
      }
      return gateway;
    },
  };
  const configuredStore = configureStore({
    reducer: {pricing: pricingReducer},
    preloadedState: {pricing: initialPricingState(options.mode)},
    middleware: getDefaultMiddleware => getDefaultMiddleware({thunk: {extraArgument: services}}),
    devTools: (import.meta.env.DEV || import.meta.env.VITE_REDUX_DEVTOOLS === 'true')
      ? {name: 'Методика ценообразования'}
      : false,
  });
  return Object.assign(configuredStore, {
    getGateway: () => services.gateway(configuredStore.getState().pricing),
  });
}

export const store = createPricingStore({mode: import.meta.env.VITE_DATA_MODE === 'demo' ? 'demo' : 'api'});
export type AppStore = ReturnType<typeof createPricingStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
