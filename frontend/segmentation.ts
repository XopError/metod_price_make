import {type ClientSegment,type Deal,type Parameters,parameters} from './contracts';
export function binIndex(price:number,low:number,high:number):0|1|2 {
  return (low===high?0:Math.min(2,Math.floor(3*(price-low)/(high-low)))) as 0|1|2;
}
export function segmentClients(deals:Deal[],p:Parameters=parameters):ClientSegment[] {
  if(!deals.length)return [];
  const low=Math.min(...deals.map(d=>d.priceMinor)),high=Math.max(...deals.map(d=>d.priceMinor));
  return [...new Set(deals.map(d=>d.clientId))].sort().map(clientId=>{
    const rows=deals.filter(d=>d.clientId===clientId),bottom=rows.filter(d=>binIndex(d.priceMinor,low,high)===0),top=rows.filter(d=>binIndex(d.priceMinor,low,high)===2);
    let reason:ClientSegment['reason']=null,score:number|null=null,code:ClientSegment['code']='insufficient_data';
    if(rows.length<p.minClientDeals)reason='too_few_deals';
    else if(low===high)reason='single_price';
    else if(Math.min(bottom.length,top.length)<p.minExtremeBinDeals)reason='too_few_extreme_bin_deals';
    else {
      // Compare rational counts to avoid floating point errors at 0.1 and 0.3.
      const numerator=BigInt(bottom.filter(d=>d.outcome==='purchase').length)*BigInt(top.length)-BigInt(top.filter(d=>d.outcome==='purchase').length)*BigInt(bottom.length);
      const denominator=BigInt(bottom.length)*BigInt(top.length);
      if(numerator<0n)reason='non_monotonic';
      else {code=numerator*10n>=denominator*3n?'high':numerator*10n>=denominator?'medium':'low';score=Math.round(Number(numerator)/Number(denominator)*1e6)/1e6;}
    }
    return {clientId,code,score,reason,dealsCount:rows.length};
  });
}
