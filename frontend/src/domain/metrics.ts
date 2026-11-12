import type {Deal,Metrics} from './contracts';
export function metrics(deals:Deal[]):Metrics {
  const n=deals.length,p=deals.filter(d=>d.outcome==='purchase').length;
  const sum=deals.reduce((value,d)=>value+BigInt(d.priceMinor),0n);
  return {clientsCount:new Set(deals.map(d=>d.clientId)).size,dealsCount:n,purchasesCount:p,refusalsCount:n-p,purchaseRate:n?Math.round(p/n*1e6)/1e6:null,refusalRate:n?Math.round((n-p)/n*1e6)/1e6:null,averagePriceMinor:n?Number((sum*2n+BigInt(n))/(BigInt(n)*2n)):null};
}
