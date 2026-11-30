import type {Advice, AdviceOutcome, Economics, Policy} from './advisor'
export type {Advice, AdviceOutcome, Economics, Policy}
export type Id = string;
export type SegmentCode = 'low'|'medium'|'high'|'insufficient_data';
export type Client = {id:Id;displayName:string};
export type Product = {key:string;name:string};
export type Scope = {productKey:string;termMonths:number;currency:'RUB';dateFrom?:string;dateTo?:string};
export type DealCreate = {clientId:Id;productKey:string;termMonths:number;currency:'RUB';priceMinor:number;outcome:'purchase'|'refusal';occurredOn:string;comment?:string};
export type Deal = DealCreate & {id:Id;createdAt:string;version?:number;updatedAt?:string};
export type DealSort='occurredOn'|'createdAt'|'priceMinor'|'client'|'outcome';
export type DealQuery = Scope & {search?:string;outcome?:Deal['outcome'];segmentCode?:SegmentCode;priceFromMinor?:number;priceToMinor?:number;offset?:number;limit?:number;sortBy?:DealSort;direction?:'asc'|'desc'};
export type Page<T> = {items:T[];total:number;offset:number;limit:number};
export type Metrics = {clientsCount:number;dealsCount:number;purchasesCount:number;refusalsCount:number;purchaseRate:number|null;refusalRate:number|null;averagePriceMinor:number|null};
export type PriceBin = Metrics & {index:0|1|2;fromMinor:number;toMinor:number;upperInclusive:boolean};
export type ClientSegment = {clientId:Id;code:SegmentCode;score:number|null;reason:'too_few_deals'|'single_price'|'too_few_extreme_bin_deals'|'non_monotonic'|null;dealsCount:number;purchaseProbability?:number|null;priceProbabilities?:PriceBin[]};
export type SegmentSummary = Metrics & {code:SegmentCode};
export type ComparisonRow = SegmentSummary & {rank:number|null};
export type Parameters = {binCount:3;minClientDeals:6;minExtremeBinDeals:2;mediumScoreFrom:0.1;highScoreFrom:0.3};
export type GroupAnalysis={code:SegmentCode;summary:SegmentSummary;priceBins:PriceBin[];refusalIncreaseFromMinor:number|null;refusalCountIncreaseFromMinor:number|null};
export type Analysis = {id:Id;scope:Scope;dataRevision:number;methodVersion:string;computedAt:string;sourceDealIds:Id[];summary:Metrics;priceBins:PriceBin[];segments:ClientSegment[];segmentSummary:SegmentSummary[];groupAnalyses:GroupAnalysis[];refusalIncreaseFromMinor:number|null;refusalCountIncreaseFromMinor:number|null;warnings:string[];parameters:Parameters};
export type DealHistory={version:number;action:string;changedAt:string;deal:Deal};
export type ApiError = {error:{code:string;message:string;fields:{path:string;code:string;message:string}[];requestId:string}};
export type CompareOptions = {segmentCodes:SegmentCode[];sortBy:'purchaseRate'|'averagePriceMinor'|'dealsCount';direction:'asc'|'desc'};
export interface PricingGateway {
  listProducts():Promise<{items:Product[];dataRevision:number}>;
  listClients(query:{search?:string;offset?:number;limit?:number}):Promise<Page<Client>&{dataRevision:number}>;
  createClient(input:{displayName:string}):Promise<{client:Client;dataRevision:number}>;
  listDeals(query:DealQuery):Promise<Page<Deal>&{dataRevision:number}>;
  createDeal(input:DealCreate,key:string):Promise<{deal:Deal;dataRevision:number}>;
  updateDeal(id:Id,input:DealCreate,expectedVersion:number):Promise<{deal:Deal;dataRevision:number}>;
  deleteDeal(id:Id,expectedVersion:number):Promise<{deletedId:Id;dataRevision:number}>;
  dealHistory(id:Id):Promise<{items:DealHistory[]}>;
  analysisSources(id:Id,query:{offset?:number;limit?:number}):Promise<Page<Deal>&{analysisId:Id;dataRevision:number}>;
  getAnalytics(scope:Scope):Promise<Analysis>;
  getDashboard(scope:Scope):Promise<{analysis:Analysis;dataRevision:number}>;
  listSegments(scope:Scope,page:{offset?:number;limit?:number}):Promise<Page<ClientSegment>&{analysisId:Id;dataRevision:number}>;
  compareSegments(scope:Scope,options:CompareOptions):Promise<{items:ComparisonRow[];analysisId:Id;dataRevision:number}>;
  advise(input:{scope:Scope;economics:Partial<Economics>;policy:Partial<Policy>}):Promise<Advice>;
  listAdvices(scope:Scope):Promise<{items:Advice[]}>;
  recordAdviceOutcome(id:Id,input:{finalPriceMinor:number;reason:string;note:string}):Promise<AdviceOutcome>;
}
export const segmentCodes:SegmentCode[]=['low','medium','high','insufficient_data'];
export const segmentNames:Record<SegmentCode,string>={low:'Низкая',medium:'Средняя',high:'Высокая',insufficient_data:'Недостаточно данных'};
export const parameters:Parameters={binCount:3,minClientDeals:6,minExtremeBinDeals:2,mediumScoreFrom:0.1,highScoreFrom:0.3};
