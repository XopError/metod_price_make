import {useRef,useState,type FormEvent} from 'react';
import {usePricing} from '../../app/Provider';
import type {Deal,DealCreate} from '../../domain/contracts';
import {businessDate,message,moneyInput} from '../../domain/validation';
import styles from './DealsPage.module.css';

export function DealForm({editing,onSaved,onCancel}:{editing?:Deal;onSaved?:()=>void;onCancel?:()=>void}){
  const {data,scope,createClient,createDeal,updateDeal}=usePricing();
  const [clientId,setClientId]=useState(editing?.clientId||''),[newClient,setNewClient]=useState(''),[price,setPrice]=useState(editing?(editing.priceMinor/100).toFixed(2):''),[outcome,setOutcome]=useState<DealCreate['outcome']|''>(editing?.outcome||'');
  const [date,setDate]=useState(editing?.occurredOn||businessDate()),[comment,setComment]=useState(editing?.comment||''),[error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false);
  const [product,setProduct]=useState(editing?.productKey||scope.productKey),[term,setTerm]=useState(String(editing?.termMonths||scope.termMonths));
  const key=useRef<{payload:string;id:string}|null>(null),pending=useRef(false);
  async function addClient(){if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const client=await createClient(newClient);setClientId(client.id);setNewClient('');}catch(e){setError(message(e));}finally{pending.current=false;setBusy(false);}}
  async function submit(event:FormEvent){
    event.preventDefault();if(pending.current)return;setError('');setSuccess('');
    try{
      if(!clientId||!outcome)throw Error('Выберите клиента и результат сделки');
      const input:DealCreate={clientId,productKey:editing?product:scope.productKey,termMonths:editing?Number(term):scope.termMonths,currency:'RUB',priceMinor:moneyInput(price),outcome,occurredOn:date,comment:comment.trim()};
      pending.current=true;setBusy(true);
      if(editing){await updateDeal(editing,input);onSaved?.();}
      else{const payload=JSON.stringify(input);if(key.current?.payload!==payload)key.current={payload,id:crypto.randomUUID()};await createDeal(input,key.current.id);key.current=null;setPrice('');setOutcome('');setComment('');setSuccess('Сделка сохранена. Показатели обновлены.');}
    }catch(e){setError(message(e));}finally{pending.current=false;setBusy(false);}
  }
  return <section className="panel"><h2>{editing?'Редактирование сделки':'Новая сделка'}</h2><p className="muted">{editing?'Изменения сохранятся в истории. Показатели будут пересчитаны.':'Пакет и срок берутся из выбранной выше выборки.'}</p>
    <form onSubmit={submit} className={styles.formGrid}>
      <label>Клиент<select required value={clientId} onChange={e=>setClientId(e.target.value)}><option value="">Выберите клиента</option>{data?.clients.map(c=><option key={c.id} value={c.id}>{c.displayName}</option>)}</select></label>
      <label>Цена, ₽<input required inputMode="decimal" placeholder="15000,00" value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>Результат<select required value={outcome} onChange={e=>setOutcome(e.target.value as typeof outcome)}><option value="">Выберите результат</option><option value="purchase">Покупка</option><option value="refusal">Отказ</option></select></label>
      <label>Дата сделки<input required type="date" max={businessDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
      {editing&&<><label>Пакет сделки<select value={product} onChange={e=>setProduct(e.target.value)}>{data?.products.map(p=><option key={p.key} value={p.key}>{p.name}</option>)}</select></label><label>Срок сделки, мес.<input required type="number" min={1} max={120} value={term} onChange={e=>setTerm(e.target.value)}/></label></>}
      <label className={styles.wide}>Комментарий<input maxLength={1000} value={comment} onChange={e=>setComment(e.target.value)}/></label>
      <div className={`${styles.wide} ${styles.inline}`}><button className="primary" disabled={busy||!data}>{busy?'Сохраняем…':editing?'Сохранить изменения':'Добавить сделку'}</button>{editing&&<button type="button" disabled={busy} onClick={onCancel}>Отменить редактирование</button>}</div>
    </form>
    {!editing&&<details className={styles.clientDetails}><summary>Добавить нового клиента</summary><div className={styles.inline}><label>Псевдоним клиента<input maxLength={120} value={newClient} onChange={e=>setNewClient(e.target.value)}/></label><button type="button" disabled={busy||!newClient.trim()} onClick={()=>void addClient()}>Создать клиента</button></div></details>}
    {error&&<p role="alert" className="error">{error}</p>}{success&&<p role="status" className="success">{success}</p>}
  </section>;
}

