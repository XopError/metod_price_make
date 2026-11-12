import {useEffect,useState} from 'react';
import {usePricing} from '../../app/Provider';
import type {DealHistory as History} from '../../domain/contracts';
import {money} from '../../shared/format';
import {message} from '../../domain/validation';
const actions:Record<string,string>={seed:'Начальные данные',migration:'Начальная версия',created:'Создание',updated:'Изменение',deleted:'Удаление'};
export function DealHistory({id,onClose}:{id:string;onClose:()=>void}){
  const {gateway}=usePricing(),[items,setItems]=useState<History[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;setLoading(true);void gateway.dealHistory(id).then(r=>{if(active)setItems(r.items);}).catch(e=>{if(active)setError(message(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[gateway,id]);
  return <section className="panel" aria-label="История сделки"><div className="section-heading"><h2>История сделки</h2><button onClick={onClose}>Закрыть историю</button></div>{loading&&<p role="status">Загружаем историю…</p>}{error&&<p className="error" role="alert">{error}</p>}<div className="table-wrap"><table><thead><tr><th>Версия</th><th>Действие</th><th>Когда</th><th>Цена</th><th>Результат</th><th>Дата сделки</th><th>Комментарий</th></tr></thead><tbody>{items.map(row=><tr key={row.version}><td>{row.version}</td><td>{actions[row.action]||row.action}</td><td>{new Date(row.changedAt).toLocaleString('ru-RU')}</td><td>{money(row.deal.priceMinor)}</td><td>{row.deal.outcome==='purchase'?'Покупка':'Отказ'}</td><td>{row.deal.occurredOn}</td><td>{row.deal.comment||'—'}</td></tr>)}</tbody></table></div></section>;
}

