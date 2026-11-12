import {useEffect,useState} from 'react';
import {usePricing} from '../../app/Provider';
import {type CompareOptions,type ComparisonRow,segmentCodes,segmentNames} from '../../domain/contracts';
import {money,percent} from '../../shared/format';
import {message} from '../../domain/validation';
import {AnalysisSources} from './AnalysisSources';
import {AnalysisView} from '../../components/AnalysisView';
import {SummaryMetrics} from '../../components/SummaryMetrics';
import styles from './AnalyticsPage.module.css';

function Comparison(){
  const {gateway,scope,data}=usePricing(),[options,setOptions]=useState<CompareOptions>({segmentCodes:[...segmentCodes],sortBy:'purchaseRate',direction:'desc'}),[rows,setRows]=useState<ComparisonRow[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false);
  useEffect(()=>{let active=true;setRows([]);setError('');if(!data)return;setLoading(true);void gateway.compareSegments(scope,options).then(result=>{if(active){if(result.dataRevision!==data.analysis.dataRevision)setError('Данные изменились. Нажмите «Обновить».');else setRows(result.items);}}).catch(e=>{if(active)setError(message(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[gateway,scope,options,data]);
  return <section className="panel"><h2>Сравнение сегментов</h2><div className="filters">{segmentCodes.map(code=><label className={styles.segmentOption} key={code}><input type="checkbox" checked={options.segmentCodes.includes(code)} onChange={e=>setOptions({...options,segmentCodes:e.target.checked?[...options.segmentCodes,code]:options.segmentCodes.filter(c=>c!==code)})}/>{segmentNames[code]}</label>)}<label>Сортировка<select value={options.sortBy} onChange={e=>setOptions({...options,sortBy:e.target.value as CompareOptions['sortBy']})}><option value="purchaseRate">Доля покупок</option><option value="averagePriceMinor">Средняя цена</option><option value="dealsCount">Число сделок</option></select></label><label>Порядок<select value={options.direction} onChange={e=>setOptions({...options,direction:e.target.value as 'asc'|'desc'})}><option value="desc">По убыванию</option><option value="asc">По возрастанию</option></select></label></div>{error&&<p role="alert" className="error">{error}</p>}{loading&&<p role="status">Сравниваем…</p>}<div className="table-wrap"><table><thead><tr><th>Место</th><th>Сегмент</th><th>Клиенты</th><th>Сделки</th><th>Средняя цена</th><th>Доля покупок</th></tr></thead><tbody>{rows.map(r=><tr key={r.code}><td>{r.rank??'—'}</td><td>{segmentNames[r.code]}</td><td>{r.clientsCount}</td><td>{r.dealsCount}</td><td>{money(r.averagePriceMinor)}</td><td>{percent(r.purchaseRate)}</td></tr>)}</tbody></table></div></section>;
}
export function AnalyticsPage(){const {data}=usePricing();return <><h1>Аналитика цены</h1><p className="muted">Статистика по пакету, сроку и периоду. Фильтры таблицы сделок к ней не применяются.</p><SummaryMetrics/><AnalysisView/><Comparison/><AnalysisSources key={data?.analysis.id}/></>;}
