import {describe,it,expect} from 'vitest';
import fixture from '../src/data/fixture.json';
import {DemoGateway} from '../src/data/gateway';
import type {DealCreate,Scope} from '../src/domain/contracts';
const scope:Scope={productKey:'service-package-a',termMonths:12,currency:'RUB'};
const input:DealCreate={...scope,clientId:fixture.clients[0].id,priceMinor:1550030,outcome:'purchase',occurredOn:'2026-09-01'};
describe('deal lifecycle',()=>{
  it('preserves source snapshots and original retry response after edit and delete',async()=>{
    const gateway=new DemoGateway(),created=await gateway.createDeal(input,'lifecycle');
    const before=await gateway.getAnalytics(scope),sources=await gateway.analysisSources(before.id,{limit:100});
    const edited=await gateway.updateDeal(created.deal.id,{...input,outcome:'refusal'},1);
    expect(edited.deal.version).toBe(2);
    const after=await gateway.getAnalytics(scope);
    expect(after.summary.purchasesCount).toBe(before.summary.purchasesCount-1);
    expect(after.dataRevision).toBe(before.dataRevision+1);
    expect(await gateway.analysisSources(before.id,{limit:100})).toEqual(sources);
    await gateway.deleteDeal(created.deal.id,2);
    expect((await gateway.getAnalytics(scope)).summary.dealsCount).toBe(before.summary.dealsCount-1);
    expect((await gateway.dealHistory(created.deal.id)).items.map(v=>v.action)).toEqual(['created','updated','deleted']);
    expect(await gateway.createDeal(input,'lifecycle')).toEqual(created);
  });
  it('rejects stale edits and invalid input without changing data',async()=>{
    const gateway=new DemoGateway(),created=await gateway.createDeal(input,'conflict');
    await gateway.updateDeal(created.deal.id,{...input,priceMinor:2000000},1);
    const before=await gateway.getAnalytics(scope);
    await expect(gateway.updateDeal(created.deal.id,input,1)).rejects.toMatchObject({error:{code:'VERSION_CONFLICT'}});
    await expect(gateway.deleteDeal(created.deal.id,1)).rejects.toMatchObject({error:{code:'VERSION_CONFLICT'}});
    await expect(gateway.updateDeal(created.deal.id,{...input,priceMinor:0},2)).rejects.toMatchObject({error:{code:'VALIDATION_ERROR'}});
    expect(await gateway.getAnalytics(scope)).toEqual(before);
  });
  it('sorts before paging and combines segment, outcome, price and client filters',async()=>{
    const gateway=new DemoGateway();
    const all=await gateway.listDeals({...scope,sortBy:'priceMinor',direction:'asc',limit:100});
    expect(all.items.map(d=>d.priceMinor)).toEqual(all.items.map(d=>d.priceMinor).sort((a,b)=>a-b));
    const page=await gateway.listDeals({...scope,sortBy:'priceMinor',direction:'asc',offset:10,limit:10});
    expect(page.items).toEqual(all.items.slice(10,20));
    const filtered=await gateway.listDeals({...scope,search:'север',outcome:'refusal',segmentCode:'high',priceFromMinor:4000000,priceToMinor:4000000});
    expect(filtered.total).toBe(2);
    await expect(gateway.createClient({displayName:' КЛИЕНТ СЕВЕР '})).rejects.toMatchObject({error:{code:'DUPLICATE_CLIENT'}});
  });
});
