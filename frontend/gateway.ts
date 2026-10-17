import fixture from './fixture.json';
import {analyze,compare} from './analytics';
import type {Analysis,Client,CompareOptions,Deal,DealCreate,DealQuery,Page,PricingGateway,Product,Scope} from './contracts';
import {invalid,validateDeal,validateScope} from './validation';
const paging=<T,>(rows:T[],q:{offset?:number;limit?:number}):Page<T>=>{
  const offset=q.offset??0,limit=q.limit??50;
  if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100)invalid('Неверная страница');
  return {items:rows.slice(offset,offset+limit),total:rows.length,offset,limit};
};
export class DemoGateway implements PricingGateway {
  private clients:Client[]=structuredClone(fixture.clients);
  private deals:Deal[]=structuredClone(fixture.deals) as Deal[];
  private products:Product[]=structuredClone(fixture.products);
  private revision=1;
  private keys=new Map<string,{payload:string;response:{deal:Deal;dataRevision:number}}>();
  private cache=new Map<string,Analysis>();
  async listProducts(){return {items:structuredClone(this.products),dataRevision:this.revision};}
  async listClients(q:{search?:string;offset?:number;limit?:number}){return {...paging(structuredClone(this.clients).filter(c=>c.displayName.toLowerCase().includes((q.search||'').trim().toLowerCase())).sort((a,b)=>a.id.localeCompare(b.id)),q),dataRevision:this.revision};}
  async createClient(input:{displayName:string}){
    const displayName=input.displayName.trim();if(!displayName||displayName.length>120)invalid('Имя клиента — от 1 до 120 символов','displayName');
    const client={id:crypto.randomUUID(),displayName};this.clients.push(client);this.revision++;
    return {client:structuredClone(client),dataRevision:this.revision};
  }
  async createDeal(input:DealCreate,key:string){
    validateDeal(input);if(!/^[\x21-\x7e]{1,128}$/.test(key))invalid('Некорректный ключ повторной отправки');
    const body={clientId:input.clientId,productKey:input.productKey,termMonths:input.termMonths,currency:input.currency,priceMinor:input.priceMinor,outcome:input.outcome,occurredOn:input.occurredOn,comment:input.comment?.trim()||''};
    const payload=JSON.stringify(body),saved=this.keys.get(key);
    if(saved){if(saved.payload!==payload)throw {error:{code:'IDEMPOTENCY_CONFLICT',message:'Этот ключ уже использован для другой сделки',fields:[],requestId:crypto.randomUUID()}};return structuredClone(saved.response);}
    if(!this.clients.some(c=>c.id===input.clientId))invalid('Клиент не найден','clientId');
    if(!this.products.some(p=>p.key===input.productKey))invalid('Пакет не найден','productKey');
    const deal={...body,id:crypto.randomUUID(),createdAt:new Date().toISOString()};this.deals.push(deal);this.revision++;
    const response={deal,dataRevision:this.revision};this.keys.set(key,{payload,response});return structuredClone(response);
  }
  async getAnalytics(scope:Scope){
    validateScope(scope);if(!this.products.some(p=>p.key===scope.productKey))invalid('Пакет не найден','productKey');
    const key=JSON.stringify([scope.productKey,scope.termMonths,scope.currency,scope.dateFrom||null,scope.dateTo||null,this.revision]);
    if(!this.cache.has(key))this.cache.set(key,analyze(this.deals.filter(d=>d.productKey===scope.productKey&&d.termMonths===scope.termMonths&&d.currency===scope.currency&&(!scope.dateFrom||d.occurredOn>=scope.dateFrom)&&(!scope.dateTo||d.occurredOn<=scope.dateTo)),scope,this.revision));
    return structuredClone(this.cache.get(key)!);
  }
  async getDashboard(scope:Scope){const analysis=await this.getAnalytics(scope);return {analysis,dataRevision:analysis.dataRevision};}
  async listDeals(q:DealQuery){
    const scope:Scope={productKey:q.productKey,termMonths:q.termMonths,currency:q.currency,...(q.dateFrom?{dateFrom:q.dateFrom}:{}),...(q.dateTo?{dateTo:q.dateTo}:{})};
    const analysis=await this.getAnalytics(scope),source=new Set(analysis.sourceDealIds),segments=new Map(analysis.segments.map(s=>[s.clientId,s.code]));
    if((q.priceFromMinor!==undefined&&(!Number.isSafeInteger(q.priceFromMinor)||q.priceFromMinor<1||q.priceFromMinor>1e12))||(q.priceToMinor!==undefined&&(!Number.isSafeInteger(q.priceToMinor)||q.priceToMinor<1||q.priceToMinor>1e12))||(q.priceFromMinor!==undefined&&q.priceToMinor!==undefined&&q.priceFromMinor>q.priceToMinor))invalid('Проверьте границы цены');
    const rows=this.deals.filter(d=>source.has(d.id)&&(!q.outcome||d.outcome===q.outcome)&&(!q.segmentCode||segments.get(d.clientId)===q.segmentCode)&&(q.priceFromMinor===undefined||d.priceMinor>=q.priceFromMinor)&&(q.priceToMinor===undefined||d.priceMinor<=q.priceToMinor)&&this.clients.find(c=>c.id===d.clientId)!.displayName.toLowerCase().includes((q.search||'').trim().toLowerCase()));
    rows.sort((a,b)=>b.occurredOn.localeCompare(a.occurredOn)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
    return {...paging(structuredClone(rows),q),dataRevision:analysis.dataRevision};
  }
  async listSegments(scope:Scope,q:{offset?:number;limit?:number}){const analysis=await this.getAnalytics(scope);return {...paging(analysis.segments,q),analysisId:analysis.id,dataRevision:analysis.dataRevision};}
  async compareSegments(scope:Scope,options:CompareOptions){
    if(options.segmentCodes.length<2||new Set(options.segmentCodes).size!==options.segmentCodes.length)invalid('Выберите минимум два разных сегмента');
    const analysis=await this.getAnalytics(scope);return {items:compare(analysis,options),analysisId:analysis.id,dataRevision:analysis.dataRevision};
  }
}
function query(input:object){const search=new URLSearchParams();for(const [key,value] of Object.entries(input)){if(value!==undefined&&value!=='')for(const item of Array.isArray(value)?value:[value])search.append(key,String(item));}return search.toString();}
export class HttpGateway implements PricingGateway {
  constructor(private base='/api/v1'){}
  private async request<T>(path:string,body?:object,key?:string):Promise<T>{
    let response:Response;
    try{response=await fetch(this.base+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{})},...(body?{body:JSON.stringify(body)}:{})});}
    catch{throw {error:{code:'NETWORK_ERROR',message:'Сервер недоступен. Проверьте подключение и повторите запрос.',fields:[],requestId:crypto.randomUUID()}};}
    if(!response.ok){let error;try{error=await response.json();}catch{error={error:{code:'INTERNAL_ERROR',message:'Ошибка сервера',fields:[],requestId:response.headers.get('X-Request-Id')||''}};}throw error;}
    return response.json();
  }
  listProducts(){return this.request<Awaited<ReturnType<PricingGateway['listProducts']>>>('/products');}
  listClients(q:{search?:string;offset?:number;limit?:number}){return this.request<Awaited<ReturnType<PricingGateway['listClients']>>>('/clients?'+query(q));}
  createClient(input:{displayName:string}){return this.request<Awaited<ReturnType<PricingGateway['createClient']>>>('/clients',input);}
  listDeals(q:DealQuery){return this.request<Awaited<ReturnType<PricingGateway['listDeals']>>>('/deals?'+query(q));}
  createDeal(input:DealCreate,key:string){return this.request<Awaited<ReturnType<PricingGateway['createDeal']>>>('/deals',input,key);}
  getAnalytics(scope:Scope){return this.request<Analysis>('/analytics?'+query(scope));}
  getDashboard(scope:Scope){return this.request<Awaited<ReturnType<PricingGateway['getDashboard']>>>('/dashboard?'+query(scope));}
  listSegments(scope:Scope,page:{offset?:number;limit?:number}){return this.request<Awaited<ReturnType<PricingGateway['listSegments']>>>('/segments?'+query({...scope,...page}));}
  compareSegments(scope:Scope,options:CompareOptions){return this.request<Awaited<ReturnType<PricingGateway['compareSegments']>>>('/comparisons?'+query({...scope,segmentCode:options.segmentCodes,sortBy:options.sortBy,direction:options.direction}));}
}
