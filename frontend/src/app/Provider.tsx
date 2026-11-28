import {useCallback, useEffect, type ReactNode} from 'react';
import type {Deal, DealCreate, Scope} from '../domain/contracts';
import {useAppDispatch, useAppSelector, useAppStore} from '../store/hooks';
import {
  createClient, createDeal, deleteDeal, filtersChanged, loadPricing,
  modeChanged, scopeChanged, selectPricing, updateDeal, type DataMode, type Filters,
} from '../store/pricingSlice';

// Shared data lives in Redux. This component manages browser subscriptions.
export function PricingProvider({children}: {children: ReactNode}) {
  const dispatch = useAppDispatch();
  const {mode, scope, filters} = useAppSelector(selectPricing);

  useEffect(() => {
    const request = dispatch(loadPricing());
    return () => request.abort();
  }, [dispatch, mode, scope, filters]);

  useEffect(() => {
    const update = () => {
      if (!document.hidden) void dispatch(loadPricing({background: true}));
    };
    const timer = window.setInterval(update, 10000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, [dispatch]);

  return children;
}

export function usePricing() {
  const state = useAppSelector(selectPricing);
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const refresh = useCallback(async () => { await dispatch(loadPricing()); }, [dispatch]);
  return {
    ...state,
    gateway: store.getGateway(),
    refresh,
    setMode: (mode: DataMode) => { dispatch(modeChanged(mode)); },
    setScope: (scope: Scope) => { dispatch(scopeChanged(scope)); },
    setFilters: (filters: Filters) => { dispatch(filtersChanged(filters)); },
    createClient: (name: string) => dispatch(createClient(name)).unwrap(),
    createDeal: (input: DealCreate, key: string) => dispatch(createDeal({input, key})).unwrap(),
    updateDeal: (deal: Deal, input: DealCreate) => dispatch(updateDeal({deal, input})).unwrap(),
    deleteDeal: (deal: Deal) => dispatch(deleteDeal(deal)).unwrap(),
  };
}
