import {type Analysis,type CompareOptions,type ComparisonRow,type Deal,type PriceBin,type Scope,parameters,segmentCodes} from './contracts';
import {binIndex,segmentClients} from './segmentation';
import {metrics} from './metrics';
export {metrics} from './metrics';
export function priceRanges(deals:Deal[],bounds?:[number,number]):PriceBin[] {
  if(!deals.length&&!bounds)return [];
  const low=bounds?.[0]??deals.reduce((a,d)=>Math.min(a,d.priceMinor),Infinity),high=bounds?.[1]??deals.reduce((a,d)=>Math.max(a,d.priceMinor),-Infinity);
  return Array.from({length:low===high?1:3},(_,i)=>({index:i as 0|1|2,fromMinor:low+(high-low)*i/3,toMinor:low+(high-low)*(i+1)/3,upperInclusive:low===high||i===2,...metrics(deals.filter(d=>binIndex(d.priceMinor,low,high)===i))}));
}
function increase(bins:PriceBin[],byCount=false):number|null {
  for(let i=1;i<bins.length;i++){const a=bins[i-1],b=bins[i];if(Math.min(a.dealsCount,b.dealsCount)>=2&&(byCount?b.refusalsCount>a.refusalsCount:b.refusalsCount*a.dealsCount>a.refusalsCount*b.dealsCount))return b.fromMinor;}return null;
}
export function analyze(deals:Deal[],scope:Scope,revision:number,id=crypto.randomUUID(),computedAt=new Date().toISOString()):Analysis {
  const priceBins=priceRanges(deals),warnings:string[]=[];
  if(!deals.length)warnings.push('NO_DATA');else if(priceBins.length===1)warnings.push('SINGLE_PRICE');
  const refusalIncreaseFromMinor=increase(priceBins);
  if(deals.length&&refusalIncreaseFromMinor===null)warnings.push('NO_SUPPORTED_REFUSAL_INCREASE');
  const bounds=deals.length?[deals.reduce((a,d)=>Math.min(a,d.priceMinor),Infinity),deals.reduce((a,d)=>Math.max(a,d.priceMinor),-Infinity)] as [number,number]:undefined;
  const segments=segmentClients(deals).map(s=>{const rows=deals.filter(d=>d.clientId===s.clientId);return {...s,purchaseProbability:metrics(rows).purchaseRate,priceProbabilities:priceRanges(rows,bounds)};});
  const assignment=new Map(segments.map(s=>[s.clientId,s.code]));
  const groupAnalyses=segmentCodes.map(code=>{const rows=deals.filter(d=>assignment.get(d.clientId)===code),bins=priceRanges(rows);return {code,summary:{code,...metrics(rows)},priceBins:bins,refusalIncreaseFromMinor:increase(bins),refusalCountIncreaseFromMinor:increase(bins,true)};});
  return {id,scope,dataRevision:revision,methodVersion:'empirical-v2',computedAt,parameters:{...parameters},sourceDealIds:deals.map(d=>d.id).sort(),summary:metrics(deals),priceBins,segments,segmentSummary:groupAnalyses.map(g=>g.summary),groupAnalyses,refusalIncreaseFromMinor,refusalCountIncreaseFromMinor:increase(priceBins,true),warnings};
}
export function compare(analysis:Analysis,options:CompareOptions):ComparisonRow[] {
  const {sortBy:key,direction,segmentCodes:codes}=options;
  const rows=analysis.segmentSummary.filter(row=>codes.includes(row.code)).map(row=>({...row,rank:null as number|null}));
  rows.sort((a,b)=>a[key]===null?(b[key]===null?segmentCodes.indexOf(a.code)-segmentCodes.indexOf(b.code):1):b[key]===null?-1:((a[key]!-b[key]!)*(direction==='desc'?-1:1)||segmentCodes.indexOf(a.code)-segmentCodes.indexOf(b.code)));
  let rank=0,previous:number|null|undefined=undefined;
  for(const row of rows){if(row[key]!==null&&row[key]!==previous)rank++;row.rank=row[key]===null?null:rank;previous=row[key];}
  return rows;
}

