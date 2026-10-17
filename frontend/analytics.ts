import {type Analysis,type CompareOptions,type ComparisonRow,type Deal,type Metrics,type PriceBin,type Scope,parameters,segmentCodes} from './contracts';
import {binIndex,segmentClients} from './segmentation';
export function metrics(deals:Deal[]):Metrics {
  const n=deals.length,p=deals.filter(d=>d.outcome==='purchase').length;
  const sum=deals.reduce((value,d)=>value+BigInt(d.priceMinor),0n);
  return {clientsCount:new Set(deals.map(d=>d.clientId)).size,dealsCount:n,purchasesCount:p,refusalsCount:n-p,purchaseRate:n?Math.round(p/n*1e6)/1e6:null,refusalRate:n?Math.round((n-p)/n*1e6)/1e6:null,averagePriceMinor:n?Number((sum*2n+BigInt(n))/(BigInt(n)*2n)):null};
}
export function analyze(deals:Deal[],scope:Scope,revision:number,id=crypto.randomUUID(),computedAt=new Date().toISOString()):Analysis {
  const priceBins:PriceBin[]=[],warnings:string[]=[];let refusalIncreaseFromMinor:number|null=null;
  if(!deals.length)warnings.push('NO_DATA');
  else {
    const low=Math.min(...deals.map(d=>d.priceMinor)),high=Math.max(...deals.map(d=>d.priceMinor));
    if(low===high)warnings.push('SINGLE_PRICE');
    for(let i=0;i<(low===high?1:3);i++)priceBins.push({index:i as 0|1|2,fromMinor:low+(high-low)*i/3,toMinor:low+(high-low)*(i+1)/3,upperInclusive:low===high||i===2,...metrics(deals.filter(d=>binIndex(d.priceMinor,low,high)===i))});
    for(let i=1;i<priceBins.length;i++){const a=priceBins[i-1],b=priceBins[i];if(Math.min(a.dealsCount,b.dealsCount)>=2 && b.refusalsCount*a.dealsCount>a.refusalsCount*b.dealsCount){refusalIncreaseFromMinor=b.fromMinor;break;}}
    if(refusalIncreaseFromMinor===null)warnings.push('NO_SUPPORTED_REFUSAL_INCREASE');
  }
  const segments=segmentClients(deals),assignment=new Map(segments.map(s=>[s.clientId,s.code]));
  return {id,scope,dataRevision:revision,methodVersion:'demo-v1',computedAt,parameters:{...parameters},sourceDealIds:deals.map(d=>d.id).sort(),summary:metrics(deals),priceBins,segments,segmentSummary:segmentCodes.map(code=>({code,...metrics(deals.filter(d=>assignment.get(d.clientId)===code))})),refusalIncreaseFromMinor,warnings};
}
export function compare(analysis:Analysis,options:CompareOptions):ComparisonRow[] {
  const {sortBy:key,direction,segmentCodes:codes}=options;
  const rows=analysis.segmentSummary.filter(row=>codes.includes(row.code)).map(row=>({...row,rank:null as number|null}));
  rows.sort((a,b)=>a[key]===null?(b[key]===null?segmentCodes.indexOf(a.code)-segmentCodes.indexOf(b.code):1):b[key]===null?-1:((a[key]!-b[key]!)*(direction==='desc'?-1:1)||segmentCodes.indexOf(a.code)-segmentCodes.indexOf(b.code)));
  let rank=0,previous:number|null|undefined=undefined;
  for(const row of rows){if(row[key]!==null&&row[key]!==previous)rank++;row.rank=row[key]===null?null:rank;previous=row[key];}
  return rows;
}
