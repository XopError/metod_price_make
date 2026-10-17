import {useRef,useState,type FormEvent} from 'react';
import {usePricing} from './Provider';
import {segmentCodes,segmentNames,type DealCreate,type DealQuery} from './contracts';
import {businessDate,message,moneyInput} from './validation';
import {money} from './format';
export function DealForm(){
  const {data,scope,createClient,createDeal}=usePricing();
  const [clientId,setClientId]=useState(''),[newClient,setNewClient]=useState(''),[price,setPrice]=useState(''),[outcome,setOutcome]=useState<DealCreate['outcome']|''>('');
  const [date,setDate]=useState(businessDate()),[comment,setComment]=useState(''),[error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false);
  const key=useRef<{payload:string;id:string}|null>(null),pending=useRef(false);
  async function addClient(){if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const client=await createClient(newClient);setClientId(client.id);setNewClient('');}catch(e){setError(message(e));}finally{pending.current=false;setBusy(false);}}
  async function submit(event:FormEvent){
    event.preventDefault();if(pending.current)return;setError('');setSuccess('');
    try{
      if(!clientId||!outcome)throw {error:{message:'Выберите клиента и результат сделки'}};
      const input:DealCreate={clientId,productKey:scope.productKey,termMonths:scope.termMonths,currency:'RUB',priceMinor:moneyInput(price),outcome,occurredOn:date,comment:comment.trim()};
      const payload=JSON.stringify(input);if(key.current?.payload!==payload)key.current={payload,id:crypto.randomUUID()};
      pending.current=true;setBusy(true);await createDeal(input,key.current.id);key.current=null;setPrice('');setOutcome('');setComment('');setSuccess('Сделка сохранена. Показатели обновлены.');
    }catch(e){setError(message(e));}finally{pending.current=false;setBusy(false);}
  }
  return <section className="panel"><h2>Новая сделка</h2><p className="muted">Пакет и срок берутся из выбранной выше выборки.</p>
    <form onSubmit={submit} className="form-grid">
      <label>Клиент<select required value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Выберите клиента</option>{data?.clients.map(c=><option key={c.id} value={c.id}>{c.displayName}</option>)}</select></label>
      <label>Цена, ₽<input required inputMode="decimal" placeholder="15000,00" value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>Результат<select required value={outcome} onChange={e=>setOutcome(e.target.value as typeof outcome)}><option value="">Выберите результат</option><option value="purchase">Покупка</option><option value="refusal">Отказ</option></select></label>
      <label>Дата сделки<input required type="date" max={businessDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label className="wide">Комментарий<input maxLength={1000} value={comment} onChange={e=>setComment(e.target.value)}/></label>
      <div className="wide"><button className="primary" disabled={busy}>{busy?'Сохраняем…':'Добавить сделку'}</button></div>
    </form>
    <details><summary>Добавить нового клиента</summary><div className="inline"><label>Псевдоним клиента<input maxLength={120} value={newClient} onChange={e=>setNewClient(e.target.value)}/></label><button type="button" disabled={busy||!newClient.trim()} onClick={()=>void addClient()}>Создать клиента</button></div></details>
    {error&&<p role="alert" className="error">{error}</p>}{success&&<p role="status" className="success">{success}</p>}
  </section>;
}
export function DealsPage(){
  const {data,filters,setFilters}=usePricing();
  const [search,setSearch]=useState(''),[outcome,setOutcome]=useState(''),[segment,setSegment]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[error,setError]=useState('');
  function apply(e:FormEvent){e.preventDefault();try{const a=from?moneyInput(from):undefined,b=to?moneyInput(to):undefined;if(a!==undefined&&b!==undefined&&a>b)throw {error:{message:'Минимальная цена больше максимальной'}};setFilters({search:search.trim(),...(outcome?{outcome:outcome as DealQuery['outcome']}:{}),...(segment?{segmentCode:segment as DealQuery['segmentCode']}:{}),priceFromMinor:a,priceToMinor:b,offset:0});setError('');}catch(e){setError(message(e));}}
  const names=new Map(data?.clients.map(c=>[c.id,c.displayName]));
  return <><h1>Сделки</h1><DealForm/><section className="panel"><h2>История предложений</h2>
    <form className="filters" onSubmit={apply}>
      <label>Поиск клиента<input value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label>Исход<select value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="">Все исходы</option><option value="purchase">Покупка</option><option value="refusal">Отказ</option></select></label>
      <label>Сегмент<select value={segment} onChange={e=>setSegment(e.target.value)}><option value="">Все сегменты</option>{segmentCodes.map(s=><option key={s} value={s}>{segmentNames[s]}</option>)}</select></label>
      <label>Цена от, ₽<input inputMode="decimal" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Цена до, ₽<input inputMode="decimal" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <button type="submit">Применить</button><button type="button" onClick={()=>{setSearch('');setOutcome('');setSegment('');setFrom('');setTo('');setError('');setFilters({});}}>Сбросить</button>
    </form>{error&&<p role="alert" className="error">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Клиент</th><th>Цена</th><th>Результат</th><th>Дата</th><th>Комментарий</th></tr></thead><tbody>{data?.deals.items.map(d=><tr key={d.id}><td>{names.get(d.clientId)||d.clientId}</td><td>{money(d.priceMinor)}</td><td>{d.outcome==='purchase'?'Покупка':'Отказ'}</td><td>{d.occurredOn}</td><td>{d.comment||'—'}</td></tr>)}</tbody></table></div>
    {data&&!data.deals.total&&<p>По этим фильтрам сделок нет.</p>}
    <div className="pagination"><span>Найдено: {data?.deals.total??'—'}</span><button disabled={!data||(filters.offset||0)===0} onClick={()=>setFilters({...filters,offset:Math.max(0,(filters.offset||0)-10)})}>Назад</button><button disabled={!data||(filters.offset||0)+10>=data.deals.total} onClick={()=>setFilters({...filters,offset:(filters.offset||0)+10})}>Далее</button></div>
  </section></>;
}
