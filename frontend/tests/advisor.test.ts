import {describe,expect,it} from 'vitest';
import {LCG,advise,evaluatePilot,illustrativePolicy,illustrativeRows,lessonDeals,lessonEconomics,lessonPolicy} from '../src/domain/advisor';

describe('советчик Р3',()=>{
  it('совпадает с серверным учебным примером',async()=>{
    const result=await advise(lessonDeals(),lessonEconomics(),lessonPolicy());
    expect(result.ruleVersion).toBe('78df0b973671d714');
    expect(result.cells.map(row=>row.priceMinor)).toEqual([100000,150000,200000]);
    expect(result.cells.map(row=>row.expectedProfitMinor)).toEqual([54000,60500,64000]);
    expect(result.startingPriceMinor).toBe(100000);
    expect(result.simpleAlternativePriceMinor).toBe(200000);
    expect(result.ceilingPriceMinor).toBe(100000);
    expect(result.status).toBe('scenario');
    expect(result.forecast.status).toBe('withheld');
    expect(result.blocksDeal).toBe(false);
    expect(result.gift.serviceMinor).toBe(-40000);
    expect(result.gift.profitMinor).toBe(-40000);
    expect(result.concession.priceMinor).toBe(50000);
    expect(result.concession.agreementRate).toBeNull();
    expect(result.personalization.status).toBe('unavailable');
  });
  it('не подставляет ноль вместо пустой себестоимости',async()=>{
    const economics=lessonEconomics();
    economics.serviceCostMinor=null;
    const result=await advise(lessonDeals(),economics,lessonPolicy());
    expect(result.moneyStatus).toBe('not_established');
    expect(result.startingPriceMinor).toBeNull();
  });
  it('держит учебные средние и не называет просадку лизинга выигрышем',()=>{
    const gain=evaluatePilot(illustrativeRows('gain'),illustrativePolicy(),400,7);
    const drop=evaluatePilot(illustrativeRows('lease_drop'),illustrativePolicy(),400,7);
    expect(gain.groups.current.meanProfitMinor).toBe(406000);
    expect(gain.deltaProfitMinor).toBe(34000);
    expect(drop.deltaProfitMinor).toBe(-16000);
    expect(gain.conclusion).toBe('данных недостаточно');
    expect(drop.conclusion).toBe('защита конверсии не пройдена');
    expect(gain.reportStatus).toBe('сценарий');
    expect(gain.profitLowerMinor).toBe(gain.profitIntervalMinor?.low);
    expect(new LCG(20261113).below(10)).toBe(6);
  });
});