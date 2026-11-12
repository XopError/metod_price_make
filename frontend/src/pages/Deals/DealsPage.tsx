import {useState,type FormEvent} from 'react';
import {usePricing} from '../../app/Provider';
import {segmentCodes,segmentNames,type Deal,type DealQuery,type DealSort} from '../../domain/contracts';
import {message,moneyInput} from '../../domain/validation';
import {money} from '../../shared/format';
import {DealForm} from './DealForm';
import {DealHistory} from './DealHistory';
import styles from './DealsPage.module.css';

export function DealsPage(){
  const {data,scope,filters,setFilters,deleteDeal}=usePricing();
  const [search,setSearch]=useState(''),[outcome,setOutcome]=useState(''),[segment,setSegment]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[error,setError]=useState('');
  const [editing,setEditing]=useState<Deal>(),[deleting,setDeleting]=useState<Deal>(),[history,setHistory]=useState<string>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  function apply(e:FormEvent){e.preventDefault();try{const a=from?moneyInput(from):undefined,b=to?moneyInput(to):undefined;if(a!==undefined&&b!==undefined&&a>b)throw Error('Минимальная цена больше максимальной');setFilters({...filters,search:search.trim(),outcome:outcome?outcome as DealQuery['outcome']:undefined,segmentCode:segment?segment as DealQuery['segmentCode']:undefined,priceFromMinor:a,priceToMinor:b,offset:0});setError('');}catch(e){setError(message(e));}}
  async function confirmDelete(){if(!deleting||busy)return;setBusy(true);setError('');try{await deleteDeal(deleting);setHistory(deleting.id);setDeleting(undefined);setNotice('Сделка удалена из текущих расчётов. История сохранена.');setFilters({...filters,offset:0});}catch(e){setError(message(e));}finally{setBusy(false);}}
  const names=new Map(data?.clients.map(c=>[c.id,c.displayName])),products=new Map(data?.products.map(p=>[p.key,p.name]));
  return <><h1>Сделки</h1><DealForm key={editing?.id||scope.productKey+':'+scope.termMonths} editing={editing} onSaved={()=>{setEditing(undefined);setNotice('Сделка изменена. Показатели обновлены.');}} onCancel={()=>setEditing(undefined)}/>
    {notice&&<p role="status" className="success">{notice}</p>}{deleting&&<section className="panel" role="alertdialog" aria-label="Удаление сделки"><h2>Удалить сделку?</h2><p>{names.get(deleting.clientId)} · {money(deleting.priceMinor)} · {deleting.occurredOn}. Запись будет исключена из аналитики; её история сохранится.</p><div className={styles.inline}><button disabled={busy} onClick={()=>void confirmDelete()}>Подтвердить удаление</button><button disabled={busy} onClick={()=>setDeleting(undefined)}>Отменить удаление</button></div></section>}
    {history&&<DealHistory key={history} id={history} onClose={()=>setHistory(undefined)}/>}
    <section className="panel"><h2>История предложений</h2>
    <form className="filters" onSubmit={apply}>
      <label>Поиск клиента<input value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label>Исход<select value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="">Все исходы</option><option value="purchase">Покупка</option><option value="refusal">Отказ</option></select></label>
      <label>Сегмент<select value={segment} onChange={e=>setSegment(e.target.value)}><option value="">Все сегменты</option>{segmentCodes.map(s=><option key={s} value={s}>{segmentNames[s]}</option>)}</select></label>
      <label>Цена от, ₽<input inputMode="decimal" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Цена до, ₽<input inputMode="decimal" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <button type="submit">Применить</button><button type="button" onClick={()=>{setSearch('');setOutcome('');setSegment('');setFrom('');setTo('');setError('');setFilters({});}}>Сбросить</button>
    </form>{error&&<p role="alert" className="error">{error}</p>}
    <div className="filters"><label>Сортировать сделки<select value={filters.sortBy??'occurredOn'} onChange={e=>setFilters({...filters,sortBy:e.target.value as DealSort,offset:0})}><option value="occurredOn">По дате сделки</option><option value="createdAt">По времени добавления</option><option value="priceMinor">По цене</option><option value="client">По клиенту</option><option value="outcome">По результату</option></select></label><label>Порядок сделок<select value={filters.direction??'desc'} onChange={e=>setFilters({...filters,direction:e.target.value as 'asc'|'desc',offset:0})}><option value="desc">По убыванию</option><option value="asc">По возрастанию</option></select></label></div>
    <div className="table-wrap"><table><thead><tr><th>Клиент</th><th>Цена</th><th>Результат</th><th>Дата</th><th>Пакет / срок</th><th>Комментарий</th><th>Действия</th></tr></thead><tbody>{data?.deals.items.map(d=><tr key={d.id}><td>{names.get(d.clientId)||d.clientId}</td><td>{money(d.priceMinor)}</td><td>{d.outcome==='purchase'?'Покупка':'Отказ'}</td><td>{d.occurredOn}</td><td>{products.get(d.productKey)} · {d.termMonths} мес.</td><td>{d.comment||'—'}</td><td><div className={styles.rowActions}><button onClick={()=>{setEditing(d);setNotice('');}}>Изменить</button><button onClick={()=>{setDeleting(d);setNotice('');}}>Удалить</button><button onClick={()=>setHistory(d.id)}>История</button></div></td></tr>)}</tbody></table></div>
    {data&&!data.deals.total&&<p>По этим фильтрам сделок нет.</p>}
    <div className="pagination"><span>Найдено: {data?.deals.total??'—'} · По 10 на странице</span><button disabled={!data||(filters.offset||0)===0} onClick={()=>setFilters({...filters,offset:Math.max(0,(filters.offset||0)-10)})}>Назад</button><button disabled={!data||(filters.offset||0)+10>=data.deals.total} onClick={()=>setFilters({...filters,offset:(filters.offset||0)+10})}>Далее</button></div>
  </section></>;
}

