import {describe,it,expect} from 'vitest';
import fixture from '../src/data/fixture.json';
import {analyze} from '../src/domain/analytics';
import {DemoGateway} from '../src/data/gateway';
import {moneyInput} from '../src/domain/validation';
import {segmentClients} from '../src/domain/segmentation';
import type {Deal,DealCreate,Scope} from '../src/domain/contracts';
const scope:Scope={productKey:'service-package-a',termMonths:12,currency:'RUB'};
describe('pricing contracts',()=>{
  it('preserves totals, unique clients and exact bin membership',()=>{const result=analyze(fixture.deals as Deal[],scope,1);expect(result.priceBins.reduce((n,b)=>n+b.dealsCount,0)).toBe(fixture.deals.length);expect(result.segmentSummary.reduce((n,b)=>n+b.clientsCount,0)).toBe(4);expect(result.segments.map(s=>s.code)).toEqual(['high','medium','low','insufficient_data']);});
  it('handles empty and one-price samples',()=>{expect(analyze([],scope,0).summary.purchaseRate).toBeNull();const same=analyze(fixture.deals.map(d=>({...d,priceMinor:100})) as Deal[],scope,1);expect(same.priceBins).toHaveLength(1);expect(same.segments[0].reason).toBe('single_price');});
  it.each([[6,'low'],[5,'medium'],[3,'high']])('classifies exact rational thresholds with %i top purchases',(purchases,code)=>{const bottom=Array.from({length:10},(_,i)=>({...fixture.deals[0],id:`b${i}`,priceMinor:100,outcome:i<6?'purchase':'refusal'} as Deal)),top=Array.from({length:10},(_,i)=>({...fixture.deals[0],id:`t${i}`,priceMinor:400,outcome:i<Number(purchases)?'purchase':'refusal'} as Deal));expect(segmentClients([...bottom,...top])[0].code).toBe(code);});
  it('parses decimal currency without float errors',()=>{expect(moneyInput('0,29')).toBe(29);expect(()=>moneyInput('0')).toThrow();expect(()=>moneyInput('1.001')).toThrow();});
  it('writes once after a retry and updates analytics revision',async()=>{const gateway=new DemoGateway(),before=await gateway.getAnalytics(scope),body:DealCreate={...scope,clientId:fixture.clients[0].id,priceMinor:1500000,outcome:'purchase',occurredOn:'2026-09-01'};const a=await gateway.createDeal(body,'one');expect(await gateway.createDeal(body,'one')).toEqual(a);await expect(gateway.createDeal({...body,priceMinor:2000000},'one')).rejects.toMatchObject({error:{code:'IDEMPOTENCY_CONFLICT'}});expect((await gateway.getAnalytics(scope)).summary.dealsCount).toBe(before.summary.dealsCount+1);});
  it('filters with AND and rejects reversed price bounds',async()=>{const gateway=new DemoGateway();const rows=await gateway.listDeals({...scope,search:'Север',outcome:'refusal',priceFromMinor:4000000,limit:1});expect(rows.total).toBe(2);expect(rows.items).toHaveLength(1);await expect(gateway.listDeals({...scope,priceFromMinor:2,priceToMinor:1})).rejects.toMatchObject({error:{code:'VALIDATION_ERROR'}});});
});
