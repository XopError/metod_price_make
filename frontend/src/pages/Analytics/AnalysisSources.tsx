import {useEffect,useState} from 'react';
import {usePricing} from '../../app/Provider';
import type {Deal} from '../../domain/contracts';
import {money} from '../../shared/format';
import {message} from '../../domain/validation';

export function AnalysisSources(){
  const {data,gateway}=usePricing();
  const analysis=data?.analysis;
  const [rows,setRows]=useState<Deal[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[loaded,setLoaded]=useState(false),[page,setPage]=useState(0);
  useEffect(()=>{setRows([]);setError('');setLoaded(false);setPage(0);},[analysis?.id,gateway]);
  if(!analysis)return null;
  const names=new Map(data?.clients.map(c=>[c.id,c.displayName]));
  async function load(){
    if(!analysis)return;
    setLoading(true);setError('');
    try{
      const result:Deal[]=[];
      for(let offset=0;;offset+=100){
        const response=await gateway.analysisSources(analysis.id,{offset,limit:100});
        if(response.dataRevision!==analysis.dataRevision)throw Error('Исходные данные изменились. Обновите анализ.');
        result.push(...response.items);
        if(offset+response.items.length>=response.total)break;
      }
      const expected=new Set(analysis.sourceDealIds);
      if(result.length!==expected.size||result.some(d=>!expected.has(d.id)))throw Error('Исходные сделки не совпали с расчётом. Обновите анализ.');
      setRows(result);setLoaded(true);setPage(0);
    }catch(e){setError(e instanceof Error?e.message:message(e));}finally{setLoading(false);}
  }
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({analysis,sourceDeals:rows},null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`analysis-${analysis!.id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="panel"><h2>На каких данных построен расчёт</h2>
    <p>В расчёте {analysis.sourceDealIds.length} сделок. Дата расчёта: {new Date(analysis.computedAt).toLocaleString('ru-RU')}. Версия: {analysis.methodVersion}.</p>
    <button disabled={loading} onClick={()=>void load()}>{loading?'Загружаем…':'Показать исходные сделки'}</button>
    {error&&<p role="alert" className="error">{error}</p>}
    {loaded&&<><p><button onClick={download}>Скачать расчёт и исходные сделки (JSON)</button></p><div className="table-wrap"><table><thead><tr><th>ID сделки</th><th>Клиент</th><th>Цена</th><th>Результат</th><th>Дата</th></tr></thead><tbody>{rows.slice(page*50,(page+1)*50).map(d=><tr key={d.id}><td>{d.id}</td><td>{names.get(d.clientId)||d.clientId}</td><td>{money(d.priceMinor)}</td><td>{d.outcome==='purchase'?'Покупка':'Отказ'}</td><td>{d.occurredOn}</td></tr>)}</tbody></table></div>
      <div className="pagination"><span>Всего: {rows.length}</span><button disabled={page===0} onClick={()=>setPage(page-1)}>Предыдущие</button><button disabled={(page+1)*50>=rows.length} onClick={()=>setPage(page+1)}>Следующие</button></div></>}
  </section>;
}
