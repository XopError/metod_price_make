import {useEffect,useState,type FormEvent} from 'react';
import {usePricing} from '../../app/Provider';
import {advise,evaluatePilot,illustrativePolicy,illustrativeRows,lessonDeals,lessonEconomics,lessonPolicy,type Advice,type PilotResult} from '../../domain/advisor';
import {message,moneyInput} from '../../domain/validation';
import {money,percent} from '../../shared/format';
import styles from './AdvicePage.module.css';

const rubles=(text:string)=>{
  const value=text.trim().replace(',','.');
  if(!value)return null;
  if(!/^\d+(\.\d{1,2})?$/.test(value))throw Error('Сумма — рубли и не больше двух знаков, либо пусто');
  const [whole,fraction='']=value.split('.');
  return Number(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')));
};
const share=(text:string)=>{
  const value=text.trim().replace(',','.');
  if(!value)return null;
  const number=Number(value);
  if(!Number.isFinite(number)||number<=0||number>=1)throw Error('Доля задаётся между 0 и 1 или остаётся пустой');
  return number;
};
const count=(text:string)=>{
  const value=text.trim();
  if(!value)return null;
  if(!/^\d+$/.test(value)||Number(value)<1)throw Error('Объём ячейки — целое от 1 или пусто');
  return Number(value);
};
const unit=(text:string)=>{
  const value=text.trim().replace(',','.');
  if(!value)return null;
  const number=Number(value);
  if(!Number.isFinite(number)||number<0||number>1)throw Error('Вероятность исхода — число от 0 до 1 или пусто');
  return number;
};
const fieldNames: Record<string, string> = {
  serviceCostMinor: 'себестоимость услуги',
  managerPayMinor: 'премия',
  checkCostMinor: 'затраты проверки',
  leaseMarginMinor: 'результат лизинга',
  outcomeShares: 'три доли исхода',
};
const plainWarning: Record<string, string> = {
  NOT_CAUSAL: 'Доля покупок по прошлой цене описывает историю. Она не доказывает, что именно цена вызвала согласие.',
  NOT_A_BLOCK: 'Совет не запрещает сделку и не меняет цену за менеджера.',
  COST_IS_ANCHOR: 'Себестоимость — ориентир расчёта, не нижняя разрешённая цена.',
  PACKAGE_PRICE: 'Цена считается на весь выбранный пакет, не как сумма отдельных услуг.',
  NO_DATA: 'Для этого пакета нет прошлых заявок. Цену не из чего сравнить.',
  SINGLE_PRICE: 'В истории одна цена. Сравнивать не с чем.',
  MONEY_NOT_ESTABLISHED: 'Результат в рублях не построен: не хватает сумм. Пустое поле не считается нулём.',
  DEALER_RANGE_MISSING: 'Диапазон дилера не задан. Цены в таблице — то, что уже называли, а не разрешённый коридор.',
  NO_SUPPORT_RULE: 'Не задано, сколько заявок нужно на одну цену. Поэтому цену не советуем.',
  NO_CEILING: 'Ни одна цена не проходит порог согласия. Поэтому цену по правилу не советуем.',
  SIMPLE_DIFFERS: 'Без порога другая цена даёт больший расчёт. Совет остаётся только среди цен, прошедших порог.',
  THIN_CELL: 'На какую-то цену мало прошлых заявок. Для неё нет надёжной доли.',
  BELOW_COST_ANCHOR: 'Есть цена ниже себестоимости. Она остаётся в таблице и не запрещается.',
  OUTSIDE_DEALER_BAND: 'Советуемая цена вне диапазона дилера. Совет её показывает и сделку не запрещает.',
};
function warningText(item: {code: string; message: string}) {
  if (plainWarning[item.code]) return plainWarning[item.code];
  return Object.entries(fieldNames).reduce((text, [key, name]) => text.replaceAll(key, name), item.message);
}
function shownPrice(value: number | null, empty: string) {
  return value === null ? empty : money(value);
}
function lead(advice: Advice) {
  if (advice.status === 'no_data') return 'По этому пакету прошлых заявок нет. Цену не из чего сравнить.';
  if (advice.moneyStatus !== 'established') return 'Сравнение в рублях не построено: не хватает сумм. Пустое поле не считается нулём.';
  const simple = shownPrice(advice.simpleAlternativePriceMinor, '');
  const recommended = shownPrice(advice.startingPriceMinor, '');
  if (advice.startingPriceMinor === null && advice.simpleAlternativePriceMinor !== null) return `По порогу согласия цену не советуем: ни одна прошлая цена его не проходит. Без порога наибольший расчёт у ${simple}. Это не разрешение на сделку.`;
  if (advice.startingPriceMinor !== null && advice.simpleAlternativePriceMinor !== null && advice.startingPriceMinor !== advice.simpleAlternativePriceMinor) return `По порогу согласия совет ${recommended}. Без порога расчёт больше у ${simple}. Берём цену внутри порога. Сделку это не запрещает.`;
  if (advice.startingPriceMinor !== null) return `По заданному правилу совет ${recommended}. Сделку это не запрещает.`;
  return 'По заданному правилу цену назвать нельзя.';
}

export function AdvicePage(){
  const {gateway,scope}=usePricing();
  const [lease,setLease]=useState(''),[cost,setCost]=useState(''),[gift,setGift]=useState(''),[pay,setPay]=useState(''),[check,setCheck]=useState('');
  const [low,setLow]=useState(''),[high,setHigh]=useState(''),[discount,setDiscount]=useState(''),[floor,setFloor]=useState(''),[cell,setCell]=useState('');
  const [link,setLink]=useState('');
  const [qService,setQService]=useState(''),[qLease,setQLease]=useState(''),[qWalk,setQWalk]=useState('');
  const [advice,setAdvice]=useState<Advice|null>(null),[banner,setBanner]=useState(''),[error,setError]=useState(''),[pilot,setPilot]=useState<PilotResult|null>(null),[example,setExample]=useState(true);
  const [finalPrice,setFinalPrice]=useState(''),[reason,setReason]=useState(''),[note,setNote]=useState(''),[saved,setSaved]=useState('');
  function economics(){return {leaseMarginMinor:rubles(lease),serviceCostMinor:rubles(cost),giftCostMinor:rubles(gift),managerPayMinor:rubles(pay),checkCostMinor:rubles(check),dealerMinMinor:rubles(low),dealerMaxMinor:rubles(high),concessionMinor:rubles(discount),leaseLink:link===''?null:link as 'fixed'|'depends',qLeaseWithService:link==='depends'?unit(qService):null,qLeaseOnly:link==='depends'?unit(qLease):null,qWalkAway:link==='depends'?unit(qWalk):null};}
  function policy(){return {agreementFloor:share(floor),minCell:count(cell),businessLiftMinor:null,deltaProfitMinor:null,deltaLease:null};}
  const exampleBanner='Учебный пример, не Европлан и не открытый пакет. На ценах 1 000, 1 500 и 2 000 ₽ по 100 заявок: купили 90, 55 и 40. Порог 0,5 проходит только 1 000 ₽.';
  async function onPackage(event:FormEvent){
    event.preventDefault();setError('');setSaved('');
    try{
      if(example){setBanner(exampleBanner);setAdvice(await advise(lessonDeals(),economics(),policy()));}
      else{setBanner('');setAdvice(await gateway.advise({scope,economics:economics(),policy:policy()}));}
    }
    catch(caught){setAdvice(null);setError(caught instanceof Error?caught.message:message(caught));}
  }
  async function showExample(){
    setExample(true);setLink('');setLease('0');setCost('400');setGift('400');setPay('0');setCheck('0');setLow('1000');setHigh('2000');setDiscount('500');setFloor('0.5');setCell('50');setQService('');setQLease('');setQWalk('');
    setError('');setSaved('');setBanner(exampleBanner);
    try{setAdvice(await advise(lessonDeals(),lessonEconomics(),lessonPolicy()));}
    catch(caught){setAdvice(null);setError(caught instanceof Error?caught.message:message(caught));}
  }
  async function showPackage(){
    setExample(false);setError('');setSaved('');setBanner('Считается открытый пакет. В учебных 24 заявках на цену мало покупок, поэтому порог 0,5 цена может не пройти.');
    try{setAdvice(await gateway.advise({scope,economics:economics(),policy:policy()}));}
    catch(caught){setAdvice(null);setError(caught instanceof Error?caught.message:message(caught));}
  }
  useEffect(()=>{void showExample();},[]);
  function onPilot(kind:'gain'|'lease_drop'){
    setError('');
    const result=evaluatePilot(illustrativeRows(kind),illustrativePolicy(),400,7);
    result.source=kind==='gain'?'Учебный пример: услуги выросли, лизинг 8 из 10 в обеих группах. Не поток Европлана.':'Учебный пример: услуги выросли, лизинг советчика 7 из 10. Не поток Европлана.';
    setPilot(result);
  }
  async function onOutcome(event:FormEvent){
    event.preventDefault();if(!advice?.createdAt)return;setError('');setSaved('');
    try{
      const outcome=await gateway.recordAdviceOutcome(advice.id,{finalPriceMinor:moneyInput(finalPrice),reason,note});
      setAdvice({...advice,outcomes:[...(advice.outcomes??[]),outcome]});setSaved('Отклонение записано. Сделка не остановлена.');setReason('');setNote('');setFinalPrice('');
    }catch(caught){setError(caught instanceof Error?caught.message:message(caught));}
  }
  return <><h1>Какую цену назвать</h1>
    <p className="muted">{example?'Открыт учебный пример трёх цен. Он считает совет и не относится к пакету сверху.':'Считается пакет, выбранный сверху.'} Сделку совет не запрещает. Это не прогноз для клиента Европлана.</p>
    <form className={styles.groups} onSubmit={onPackage}>
      <section className="panel">
        <h2>1. Деньги, которые уже известны</h2>
        <p className={styles.hint}>Пишите рубли. Пустое поле значит «не знаем» и не превращается в ноль. Ноль ставьте только если ноль утверждён.</p>
        <div className="filters">
          <label>Себестоимость услуги, ₽<input value={cost} onChange={e=>setCost(e.target.value)} placeholder="без неё рублёвый расчёт не строится"/></label>
          <label>Премия менеджеру, ₽<input value={pay} onChange={e=>setPay(e.target.value)} placeholder="0, если утвердили ноль"/></label>
          <label>Затраты проверки, ₽<input value={check} onChange={e=>setCheck(e.target.value)} placeholder="0, если утвердили ноль"/></label>
          <label>Себестоимость подарка, ₽<input value={gift} onChange={e=>setGift(e.target.value)} placeholder="только для строки про подарок"/></label>
          <label>Нижняя цена дилера, ₽<input value={low} onChange={e=>setLow(e.target.value)} placeholder="вместе с верхней или пусто"/></label>
          <label>Верхняя цена дилера, ₽<input value={high} onChange={e=>setHigh(e.target.value)} placeholder="вместе с нижней или пусто"/></label>
          <label>Возможная уступка, ₽<input value={discount} onChange={e=>setDiscount(e.target.value)} placeholder="на сколько можно снизить цену"/></label>
        </div>
      </section>
      <section className="panel">
        <h2>2. Зависит ли лизинг от цены услуги</h2>
        <p className={styles.hint}>Пока выбрано «не знаю», результат лизинга в выбор цены не входит.</p>
        <div className="filters">
          <label>Связь<select value={link} onChange={e=>setLink(e.target.value)}><option value="">не знаю</option><option value="fixed">лизинг уже решён и от цены услуги не зависит</option><option value="depends">цена услуги может сорвать лизинг</option></select></label>
          <label>Результат лизинга, ₽<input value={lease} onChange={e=>setLease(e.target.value)} placeholder="пусто = не задано"/></label>
        </div>
        {link==='depends'&&<><p className={styles.hint}>Три доли — ваше предположение, не расчёт программы. В сумме они должны дать 1. Например 0,5, 0,3 и 0,2.</p><div className="filters"><label>Доля: возьмёт лизинг и услугу<input value={qService} onChange={e=>setQService(e.target.value)} placeholder="0,5"/></label><label>Доля: возьмёт только лизинг<input value={qLease} onChange={e=>setQLease(e.target.value)} placeholder="0,3"/></label><label>Доля: откажется от лизинга<input value={qWalk} onChange={e=>setQWalk(e.target.value)} placeholder="0,2"/></label></div></>}
      </section>
      <section className="panel">
        <h2>3. Когда цену можно советовать</h2>
        <p className={styles.hint}>Совет называет цену только если на ней достаточно прошлых заявок и осторожная оценка доли покупок не ниже порога. Порог относится к покупке услуги, не к заключению лизинга.</p>
        <div className="filters">
          <label>Порог доли покупок<input value={floor} onChange={e=>setFloor(e.target.value)} placeholder="например 0,5"/></label>
          <label>Минимум заявок на одну цену<input value={cell} onChange={e=>setCell(e.target.value)} placeholder="в примере — 50"/></label>
        </div>
        <div className={styles.actions}>
          <button className="primary" type="submit">{example?'Пересчитать пример':'Посчитать пакет'}</button>
          <button type="button" onClick={()=>void showExample()}>Показать пример с советом</button>
          <button type="button" onClick={()=>void showPackage()}>Считать открытый пакет</button>
        </div>
      </section>
    </form>
    {error&&<p className="error" role="alert">{error}</p>}
    {banner&&<p className={styles.lesson}>{banner}</p>}
    {advice&&<section className="panel">
      <h2>Ответ</h2>
      <p className={styles.lead}>{lead(advice)}</p>
      <p className="muted">Персональный прогноз клиенту не выдаётся. Это сценарий на учебных заявках.</p>
      <div className={styles.grid}>
        <div className={advice.startingPriceMinor===null?styles.card:styles.picked}><span>Цена по порогу согласия</span><strong>{shownPrice(advice.startingPriceMinor, 'не советуем')}</strong></div>
        <div className={styles.card}><span>Цена без порога</span><strong>{shownPrice(advice.simpleAlternativePriceMinor, 'не из чего считать')}</strong></div>
        <div className={styles.card}><span>Себестоимость</span><strong>{shownPrice(advice.costAnchorMinor, 'не задана')}</strong></div>
      </div>
      <p>Подарок отдельно: услуга {shownPrice(advice.gift.serviceMinor, 'не задана')}, лизинг {shownPrice(advice.gift.leaseMinor, 'не задан')}, вместе {shownPrice(advice.gift.profitMinor, 'не задано')}. {advice.gift.message}</p>
      <p>Уступка: {shownPrice(advice.concession.priceMinor, 'не задана')}. {advice.concession.message}</p>
      <PriceChart cells={advice.cells}/>
      {!!advice.cells.length&&<div className="table-wrap"><table><thead><tr><th>Цена</th><th>Прошлых заявок</th><th>Купили</th><th>Отказались</th><th>Доля покупок</th><th>Осторожная оценка доли</th><th>Результат на заявку</th></tr></thead><tbody>
        {advice.cells.map(row=><tr key={row.priceMinor}><td>{money(row.priceMinor)}{row.isStarting?' — совет':''}</td><td>{row.dealsCount}</td><td>{row.purchasesCount}</td><td>{row.refusalsCount}</td><td>{percent(row.agreementRate)}</td><td>{percent(row.wilsonLowerOneSided)}</td><td>{shownPrice(row.expectedProfitMinor, 'не задан')}</td></tr>)}
      </tbody></table></div>}
      <p className="muted">Осторожная оценка — нижняя граница доли покупок. Цена по порогу берётся только если эта граница не ниже заданного порога.</p>
      <details>
        <summary>Почему такой ответ</summary>
        <ul>{advice.warnings.map(item=><li key={item.code}>{warningText(item)}</li>)}</ul>
        <ul>{advice.assumptions.map(item=><li key={item}>{item}</li>)}</ul>
      </details>
      {advice.createdAt&&<form className="filters" onSubmit={onOutcome}><h2>Что в итоге назвали клиенту</h2><p className={styles.hint}>Если назвали другую цену, запишите её. Сделка от этой записи не останавливается.</p><label>Названная цена, ₽<input value={finalPrice} onChange={e=>setFinalPrice(e.target.value)} required/></label><label>Почему цена другая<input value={reason} onChange={e=>setReason(e.target.value)} required/></label><label>Что ещё изменилось<input value={note} onChange={e=>setNote(e.target.value)}/></label><button type="submit">Записать</button></form>}
      {saved&&<p className="success">{saved}</p>}
      {!!advice.outcomes?.length&&<ul>{advice.outcomes.map(item=><li key={item.id}>{money(item.finalPriceMinor)} — {item.reason}{item.note?`. ${item.note}`:''}</li>)}</ul>}
    </section>}
    <details className="panel">
      <summary>Откуда прошлые заявки и учебные проверки</summary>
      <p>В открытом пакете 24 учебные заявки. Этого мало, чтобы порог 0,5 дал совет. Пример с советом — отдельные 300 заявок на три цены. Оба набора не данные Европлана.</p>
      <p className="muted">Кнопки ниже считают учебный пилот, не этот пакет. Статус такого расчёта — сценарий.</p>
      <div className="filters"><button type="button" onClick={()=>onPilot('gain')}>Услуги выросли, лизинг тот же</button><button type="button" onClick={()=>onPilot('lease_drop')}>Услуги выросли, лизинг просел</button></div>
      {pilot&&<div className={styles.grid}><div className={styles.card}><span>Статус</span><strong>{pilot.reportStatus}</strong></div><div className={styles.card}><span>Вывод</span><strong>{pilot.conclusion}</strong></div><div className={styles.card}><span>Разница на заявку</span><strong>{money(pilot.deltaProfitMinor)}</strong></div></div>}
      {pilot&&<p>{pilot.source} В вывод входят все назначенные, включая тех, кто не последовал совету. {pilot.profitBoundRole}. {pilot.profitOneSidedRole}.</p>}
    </details></>;
}

function PriceChart({cells}:{cells:Advice['cells']}){
  const ready=cells.filter(row=>row.expectedProfitMinor!==null);
  if(!ready.length)return <p>График ожидаемого результата не строится: денег для сравнения цен недостаточно. Калибровка не строится: прогноза модели нет.</p>;
  const width=520,height=160,pad=28;
  const values=ready.map(row=>row.expectedProfitMinor!);
  const min=Math.min(...values,0),max=Math.max(...values,0),span=max-min||1;
  const step=width/ready.length;
  const y=(value:number)=>height-pad-((value-min)/span)*(height-pad*2);
  return <figure>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Ожидаемый результат по цене">
      {ready.map((row,index)=>{
        const x=index*step+8,top=y(row.expectedProfitMinor!),base=y(Math.min(max,Math.max(min,0)));
        return <rect key={row.priceMinor} x={x} y={Math.min(top,base)} width={Math.max(step-16,8)} height={Math.max(Math.abs(base-top),1)} fill={row.isStarting?'#1f4e79':'#8aa4be'}/>;
      })}
    </svg>
    <figcaption>Высота столбца — расчётный результат одной заявки при этой цене. Это не прогноз для клиента.</figcaption>
  </figure>;
}