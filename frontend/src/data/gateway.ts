import fixture from './fixture.json';
import {analyze,compare} from '../domain/analytics';
import {advise} from '../domain/advisor';
import type {Advice,Analysis,Client,CompareOptions,Deal,DealCreate,DealHistory,DealQuery,Economics,Page,Policy,PricingGateway,Product,Scope} from '../domain/contracts';
import {invalid,validateDeal,validateScope} from '../domain/validation';
const paging=<T,>(rows:T[],q:{offset?:number;limit?:number}):Page<T>=>{
  const offset=q.offset??0,limit=q.limit??50;
  if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100)invalid('Неверная страница');
  return {items:rows.slice(offset,offset+limit),total:rows.length,offset,limit};
};
function fail(code:string,message:string):never{throw {error:{code,message,fields:[],requestId:crypto.randomUUID()}};}
export class DemoGateway implements PricingGateway {
  private clients:Client[]=structuredClone(fixture.clients);
  private deals:Deal[]=structuredClone(fixture.deals).map(d=>({...d,version:1,updatedAt:d.createdAt})) as Deal[];
  private products:Product[]=structuredClone(fixture.products);
  private revision=1;
  private keys=new Map<string,{payload:string;response:{deal:Deal;dataRevision:number}}>();
  private cache=new Map<string,Analysis>();
  private sources=new Map<string,Deal[]>();
  private history=new Map<string,DealHistory[]>(this.deals.map(d=>[d.id,[{version:1,action:'seed',changedAt:d.createdAt,deal:structuredClone(d)}]]));
  private advices:Advice[]=[];
  async listProducts(){return {items:structuredClone(this.products),dataRevision:this.revision};}
  async listClients(q:{search?:string;offset?:number;limit?:number}){return {...paging(structuredClone(this.clients).filter(c=>c.displayName.toLowerCase().includes((q.search||'').trim().toLowerCase())).sort((a,b)=>a.id.localeCompare(b.id)),q),dataRevision:this.revision};}
  async createClient(input:{displayName:string}){
    const displayName=input.displayName.trim();if(!displayName||displayName.length>120)invalid('Имя клиента — от 1 до 120 символов','displayName');
    if(this.clients.some(c=>c.displayName.toLowerCase()===displayName.toLowerCase()))fail('DUPLICATE_CLIENT','Клиент с таким именем уже существует');
    const client={id:crypto.randomUUID(),displayName};this.clients.push(client);this.revision++;return {client:structuredClone(client),dataRevision:this.revision};
  }
  private relations(input:DealCreate){
    validateDeal(input);
    if(!this.clients.some(c=>c.id===input.clientId))invalid('Клиент не найден','clientId');
    if(!this.products.some(p=>p.key===input.productKey))invalid('Пакет не найден','productKey');
  }
  private record(deal:Deal,action:string){const rows=this.history.get(deal.id)||[];rows.push({version:deal.version??1,action,changedAt:deal.updatedAt??deal.createdAt,deal:structuredClone(deal)});this.history.set(deal.id,rows);}
  async createDeal(input:DealCreate,key:string){
    validateDeal(input);if(!/^[\x21-\x7e]{1,128}$/.test(key))invalid('Некорректный ключ повторной отправки');
    const body={...input,comment:input.comment?.trim()||''},payload=JSON.stringify(body),saved=this.keys.get(key);
    if(saved){if(saved.payload!==payload)fail('IDEMPOTENCY_CONFLICT','Этот ключ уже использован для другой сделки');return structuredClone(saved.response);}
    this.relations(input);
    const now=new Date().toISOString(),deal:Deal={...body,id:crypto.randomUUID(),createdAt:now,updatedAt:now,version:1};this.deals.push(deal);this.revision++;this.record(deal,'created');
    const response={deal:structuredClone(deal),dataRevision:this.revision};this.keys.set(key,{payload,response});return structuredClone(response);
  }
  async updateDeal(id:string,input:DealCreate,expectedVersion:number){
    this.relations(input);const index=this.deals.findIndex(d=>d.id===id);if(index<0)fail('NOT_FOUND','Сделка не найдена');
    const old=this.deals[index];if((old.version??1)!==expectedVersion)fail('VERSION_CONFLICT','Сделка уже изменена. Обновите данные.');
    const deal:Deal={...input,comment:input.comment?.trim()||'',id,createdAt:old.createdAt,updatedAt:new Date().toISOString(),version:expectedVersion+1};
    this.deals[index]=deal;this.revision++;this.record(deal,'updated');return {deal:structuredClone(deal),dataRevision:this.revision};
  }
  async deleteDeal(id:string,expectedVersion:number){
    const index=this.deals.findIndex(d=>d.id===id);if(index<0)fail('NOT_FOUND','Сделка не найдена');
    const old=this.deals[index];if((old.version??1)!==expectedVersion)fail('VERSION_CONFLICT','Сделка уже изменена. Обновите данные.');
    this.record({...old,version:expectedVersion+1,updatedAt:new Date().toISOString()},'deleted');this.deals.splice(index,1);this.revision++;return {deletedId:id,dataRevision:this.revision};
  }
  async dealHistory(id:string){const rows=this.history.get(id);if(!rows)fail('NOT_FOUND','Сделка не найдена');return {items:structuredClone(rows)};}
  async getAnalytics(scope:Scope){
    validateScope(scope);if(!this.products.some(p=>p.key===scope.productKey))invalid('Пакет не найден','productKey');
    const key=JSON.stringify([scope.productKey,scope.termMonths,scope.currency,scope.dateFrom||null,scope.dateTo||null,this.revision]);
    if(!this.cache.has(key)){
      const rows=this.deals.filter(d=>d.productKey===scope.productKey&&d.termMonths===scope.termMonths&&d.currency===scope.currency&&(!scope.dateFrom||d.occurredOn>=scope.dateFrom)&&(!scope.dateTo||d.occurredOn<=scope.dateTo));
      const result=analyze(rows,scope,this.revision);this.cache.set(key,result);this.sources.set(result.id,structuredClone(rows));
    }
    return structuredClone(this.cache.get(key)!);
  }
  async analysisSources(id:string,q:{offset?:number;limit?:number}){
    const source=this.sources.get(id),analysis=[...this.cache.values()].find(a=>a.id===id);if(!source||!analysis)fail('NOT_FOUND','Расчёт не найден');
    return {...paging(structuredClone(source),q),analysisId:id,dataRevision:analysis.dataRevision};
  }
  async getDashboard(scope:Scope){const analysis=await this.getAnalytics(scope);return {analysis,dataRevision:analysis.dataRevision};}
  async listDeals(q:DealQuery){
    const scope:Scope={productKey:q.productKey,termMonths:q.termMonths,currency:q.currency,...(q.dateFrom?{dateFrom:q.dateFrom}:{}),...(q.dateTo?{dateTo:q.dateTo}:{})};
    const analysis=await this.getAnalytics(scope),source=new Set(analysis.sourceDealIds),segments=new Map(analysis.segments.map(s=>[s.clientId,s.code]));
    if((q.priceFromMinor!==undefined&&(!Number.isSafeInteger(q.priceFromMinor)||q.priceFromMinor<1||q.priceFromMinor>1e12))||(q.priceToMinor!==undefined&&(!Number.isSafeInteger(q.priceToMinor)||q.priceToMinor<1||q.priceToMinor>1e12))||(q.priceFromMinor!==undefined&&q.priceToMinor!==undefined&&q.priceFromMinor>q.priceToMinor))invalid('Проверьте границы цены');
    const rows=this.deals.filter(d=>source.has(d.id)&&(!q.outcome||d.outcome===q.outcome)&&(!q.segmentCode||segments.get(d.clientId)===q.segmentCode)&&(q.priceFromMinor===undefined||d.priceMinor>=q.priceFromMinor)&&(q.priceToMinor===undefined||d.priceMinor<=q.priceToMinor)&&this.clients.find(c=>c.id===d.clientId)!.displayName.toLowerCase().includes((q.search||'').trim().toLowerCase()));
    const sort=q.sortBy??'occurredOn',direction=q.direction??'desc';
    if(!['occurredOn','createdAt','priceMinor','client','outcome'].includes(sort)||!['asc','desc'].includes(direction))invalid('Некорректная сортировка');
    const value=(d:Deal)=>sort==='client'?this.clients.find(c=>c.id===d.clientId)!.displayName.toLowerCase():d[sort as 'occurredOn'|'createdAt'|'priceMinor'|'outcome'];
    rows.sort((a,b)=>{const av=value(a),bv=value(b);return (av===bv?0:av<bv?-1:1)*(direction==='desc'?-1:1)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id);});
    return {...paging(structuredClone(rows),q),dataRevision:analysis.dataRevision};
  }
  async listSegments(scope:Scope,q:{offset?:number;limit?:number}){const analysis=await this.getAnalytics(scope);return {...paging(analysis.segments,q),analysisId:analysis.id,dataRevision:analysis.dataRevision};}
  async compareSegments(scope:Scope,options:CompareOptions){
    if(options.segmentCodes.length<2||new Set(options.segmentCodes).size!==options.segmentCodes.length)invalid('Выберите минимум два разных сегмента');
    const analysis=await this.getAnalytics(scope);return {items:compare(analysis,options),analysisId:analysis.id,dataRevision:analysis.dataRevision};
  }
  private sameScope(left:Scope,right:Scope){return left.productKey===right.productKey&&left.termMonths===right.termMonths&&left.currency===right.currency&&(left.dateFrom||'')===(right.dateFrom||'')&&(left.dateTo||'')===(right.dateTo||'');}
  async advise(input:{scope:Scope;economics:Partial<Economics>;policy:Partial<Policy>}){
    validateScope(input.scope);if(!this.products.some(p=>p.key===input.scope.productKey))invalid('Пакет не найден','productKey');
    const rows=this.deals.filter(d=>d.productKey===input.scope.productKey&&d.termMonths===input.scope.termMonths&&d.currency===input.scope.currency&&(!input.scope.dateFrom||d.occurredOn>=input.scope.dateFrom)&&(!input.scope.dateTo||d.occurredOn<=input.scope.dateTo));
    const result=await advise(rows.map(d=>({priceMinor:d.priceMinor,outcome:d.outcome})),input.economics,input.policy,input.scope,this.revision,crypto.randomUUID(),new Date().toISOString());
    this.advices.push(result);return structuredClone(result);
  }
  async listAdvices(scope:Scope){return {items:structuredClone(this.advices.filter(item=>this.sameScope(item.scope as Scope,scope)).slice(-20).reverse())};}
  async recordAdviceOutcome(id:string,input:{finalPriceMinor:number;reason:string;note:string}){
    const found=this.advices.find(item=>item.id===id);if(!found)fail('NOT_FOUND','Рекомендация не найдена');
    const reason=input.reason.trim();if(!reason||reason.length>300)invalid('Укажите причину отклонения','reason');
    const outcome={id:crypto.randomUUID(),adviceId:id,finalPriceMinor:input.finalPriceMinor,reason,note:input.note.trim(),recordedAt:new Date().toISOString()};
    found.outcomes=[...(found.outcomes??[]),outcome];return outcome;
  }
}
function query(input:object){const search=new URLSearchParams();for(const [key,value] of Object.entries(input)){if(value!==undefined&&value!=='')for(const item of Array.isArray(value)?value:[value])search.append(key,String(item));}return search.toString();}
export class HttpGateway implements PricingGateway {
  constructor(private base='/api/v1'){}
  private async request<T>(path:string,body?:object,key?:string,method?:string):Promise<T>{
    let response:Response;const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),15000);
    try{response=await fetch(this.base+path,{signal:controller.signal,method:method||(body?'POST':'GET'),headers:{...(body?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:JSON.stringify(body)}:{})});}
    catch{throw {error:{code:'NETWORK_ERROR',message:'Сервер недоступен или не ответил вовремя. Повторите запрос.',fields:[],requestId:crypto.randomUUID()}};}
    finally{window.clearTimeout(timer);}
    if(!response.ok){let error;try{error=await response.json();}catch{error={error:{code:'INTERNAL_ERROR',message:'Ошибка сервера',fields:[],requestId:response.headers.get('X-Request-Id')||''}};}throw error;}
    return response.json();
  }
  listProducts(){return this.request<Awaited<ReturnType<PricingGateway['listProducts']>>>('/products');}
  listClients(q:{search?:string;offset?:number;limit?:number}){return this.request<Awaited<ReturnType<PricingGateway['listClients']>>>('/clients?'+query(q));}
  createClient(input:{displayName:string}){return this.request<Awaited<ReturnType<PricingGateway['createClient']>>>('/clients',input);}
  listDeals(q:DealQuery){return this.request<Awaited<ReturnType<PricingGateway['listDeals']>>>('/deals?'+query(q));}
  createDeal(input:DealCreate,key:string){return this.request<Awaited<ReturnType<PricingGateway['createDeal']>>>('/deals',input,key);}
  updateDeal(id:string,input:DealCreate,expectedVersion:number){return this.request<Awaited<ReturnType<PricingGateway['updateDeal']>>>('/deals/'+encodeURIComponent(id),{...input,expectedVersion},undefined,'PUT');}
  deleteDeal(id:string,expectedVersion:number){return this.request<Awaited<ReturnType<PricingGateway['deleteDeal']>>>('/deals/'+encodeURIComponent(id)+'?'+query({expectedVersion}),undefined,undefined,'DELETE');}
  dealHistory(id:string){return this.request<Awaited<ReturnType<PricingGateway['dealHistory']>>>('/deals/'+encodeURIComponent(id)+'/history');}
  analysisSources(id:string,q:{offset?:number;limit?:number}){return this.request<Awaited<ReturnType<PricingGateway['analysisSources']>>>('/analyses/'+encodeURIComponent(id)+'/sources?'+query(q));}
  getAnalytics(scope:Scope){return this.request<Analysis>('/analytics?'+query(scope));}
  getDashboard(scope:Scope){return this.request<Awaited<ReturnType<PricingGateway['getDashboard']>>>('/dashboard?'+query(scope));}
  listSegments(scope:Scope,page:{offset?:number;limit?:number}){return this.request<Awaited<ReturnType<PricingGateway['listSegments']>>>('/segments?'+query({...scope,...page}));}
  compareSegments(scope:Scope,options:CompareOptions){return this.request<Awaited<ReturnType<PricingGateway['compareSegments']>>>('/comparisons?'+query({...scope,segmentCode:options.segmentCodes,sortBy:options.sortBy,direction:options.direction}));}
  advise(input:{scope:Scope;economics:Partial<Economics>;policy:Partial<Policy>}){return this.request<Advice>('/advice',input);}
  listAdvices(scope:Scope){return this.request<{items:Advice[]}>('/advice?'+query(scope));}
  recordAdviceOutcome(id:string,input:{finalPriceMinor:number;reason:string;note:string}){return this.request<Awaited<ReturnType<PricingGateway['recordAdviceOutcome']>>>('/advice/'+encodeURIComponent(id)+'/outcome',input);}
}

