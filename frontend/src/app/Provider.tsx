import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {Analysis,Client,Deal,DealCreate,DealQuery,Page,PricingGateway,Product,Scope} from '../domain/contracts';
import {DemoGateway,HttpGateway} from '../data/gateway';
import {message} from '../domain/validation';
type Filters=Pick<DealQuery,'search'|'outcome'|'segmentCode'|'priceFromMinor'|'priceToMinor'|'offset'|'sortBy'|'direction'>;
type Data={analysis:Analysis;clients:Client[];products:Product[];deals:Page<Deal>};
type Context={mode:'demo'|'api';setMode:(m:'demo'|'api')=>void;scope:Scope;setScope:(s:Scope)=>void;filters:Filters;setFilters:(f:Filters)=>void;data:Data|null;loading:boolean;error:string;gateway:PricingGateway;refresh:()=>Promise<void>;createClient:(name:string)=>Promise<Client>;createDeal:(input:DealCreate,key:string)=>Promise<void>;updateDeal:(deal:Deal,input:DealCreate)=>Promise<void>;deleteDeal:(deal:Deal)=>Promise<void>};
const PricingContext=createContext<Context|null>(null);
export function PricingProvider({children}:{children:ReactNode}){
  const [mode,setMode]=useState<'demo'|'api'>(import.meta.env.VITE_DATA_MODE==='demo'?'demo':'api');
  const gateway=useMemo<PricingGateway>(()=>mode==='demo'?new DemoGateway():new HttpGateway(),[mode]);
  const [scope,setScopeValue]=useState<Scope>({productKey:'service-package-a',termMonths:12,currency:'RUB'});
  const [filters,setFilters]=useState<Filters>({});
  const [data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const sequence=useRef(0),reloadRef=useRef<(background?:boolean)=>Promise<void>>(async()=>{});
  const load=useCallback(async(background=false)=>{
    const token=++sequence.current;if(!background){setLoading(true);setData(null);}setError('');
    try {
      for(let attempt=0;attempt<3;attempt++){
        const [dashboard,products,deals,firstClients]=await Promise.all([gateway.getDashboard(scope),gateway.listProducts(),gateway.listDeals({...scope,...filters,limit:10}),gateway.listClients({limit:100})]);
        const clients=[...firstClients.items];let coherent=true;
        for(let offset=100;offset<firstClients.total;offset+=100){const page=await gateway.listClients({offset,limit:100});clients.push(...page.items);if(page.dataRevision!==firstClients.dataRevision)coherent=false;}
        const revisions=[products.dataRevision,deals.dataRevision,firstClients.dataRevision,dashboard.analysis.dataRevision,dashboard.dataRevision];
        if(coherent&&revisions.every(r=>r===dashboard.dataRevision)){
          if(token===sequence.current)setData({analysis:dashboard.analysis,products:products.items,clients,deals});return;
        }
      }
      throw Error('Данные меняются. Обновите страницу ещё раз.');
    }catch(caught){if(token===sequence.current)setError(caught instanceof Error?caught.message:message(caught));}
    finally{if(token===sequence.current)setLoading(false);}
  },[gateway,scope,filters]);
  reloadRef.current=load;
  useEffect(()=>{void load();return()=>{sequence.current++;};},[load]);
  useEffect(()=>{const update=()=>{if(!document.hidden)void reloadRef.current(true);};const timer=window.setInterval(update,10000);window.addEventListener('focus',update);return()=>{window.clearInterval(timer);window.removeEventListener('focus',update);};},[]);
  const refresh=useCallback(()=>reloadRef.current(),[]);
  const setScope=useCallback((value:Scope)=>{setScopeValue(value);setFilters({});},[]);
  async function createClient(name:string){const result=await gateway.createClient({displayName:name});await refresh();return result.client;}
  async function createDeal(input:DealCreate,key:string){await gateway.createDeal(input,key);await refresh();}
  async function updateDeal(deal:Deal,input:DealCreate){await gateway.updateDeal(deal.id,input,deal.version??1);await refresh();}
  async function deleteDeal(deal:Deal){await gateway.deleteDeal(deal.id,deal.version??1);await refresh();}
  return <PricingContext.Provider value={{mode,setMode,scope,setScope,filters,setFilters,data,loading,error,gateway,refresh,createClient,createDeal,updateDeal,deleteDeal}}>{children}</PricingContext.Provider>;
}
export function usePricing(){const context=useContext(PricingContext);if(!context)throw Error('PricingProvider is required');return context;}
