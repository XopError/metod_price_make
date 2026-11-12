import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {usePricing} from '../app/Provider';
import {type PriceBin,type SegmentCode,segmentCodes,segmentNames} from '../domain/contracts';
import {money,percent} from '../shared/format';

function Chart({bins,counts}:{bins:PriceBin[];counts:boolean}){
  const node=useRef<HTMLDivElement>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    setError('');
    const element=node.current;if(!element)return;let active=true;let purge:(()=>void)|undefined;
    void import('plotly.js-basic-dist-min').then(async({default:plotly})=>{
      if(!active)return;
      const x=bins.map(b=>`${money(b.fromMinor)} — ${money(b.toMinor)}`);
      const customdata=bins.map(b=>[b.dealsCount,b.purchasesCount,b.refusalsCount]);
      const trace=(field:'purchaseRate'|'refusalRate'|'purchasesCount'|'refusalsCount',name:string,color:string)=>({x,y:bins.map(b=>b[field]===null?null:b[field]!*(counts?1:100)),type:'scatter',mode:'lines+markers',name,line:{color,width:2},marker:{size:8},connectgaps:false,customdata,hovertemplate:'%{x}<br>%{y:.1f}'+(counts?'':'%')+'<br>Сделок: %{customdata[0]}<br>Покупок: %{customdata[1]}<br>Отказов: %{customdata[2]}<extra>%{fullData.name}</extra>'});
      await plotly.react(element,[trace(counts?'purchasesCount':'purchaseRate','Покупки','#345b76'),trace(counts?'refusalsCount':'refusalRate','Отказы','#8a8f98')],{margin:{l:50,r:20,t:20,b:90},height:330,paper_bgcolor:'white',plot_bgcolor:'white',font:{family:'Arial, sans-serif',color:'#414b56'},xaxis:{title:{text:'Предложенная цена, ₽'},tickangle:0},yaxis:{...(counts?{rangemode:'tozero'}:{range:[0,100]}),title:{text:counts?'Количество':'Доля, %'},gridcolor:'#edf0f3'},legend:{orientation:'h',y:1.14}}, {responsive:false,displayModeBar:false});
      if(!active){plotly.purge(element);return;}
      const observer=new ResizeObserver(()=>{
        if(!active||!element.isConnected||!element.getClientRects().length)return;
        void plotly.Plots.resize(element).catch(()=>{if(active&&element.isConnected)setError('Не удалось обновить график. Обновите страницу.');});
      });
      observer.observe(element);purge=()=>{observer.disconnect();plotly.purge(element);};
    }).catch(()=>{if(active)setError('Не удалось загрузить график. Обновите страницу.');});
    return()=>{active=false;purge?.();};
  },[bins,counts]);
  return <>{error&&<p role="alert" className="error">{error}</p>}<div ref={node} role="img" aria-label="График долей покупок и отказов по диапазонам цены"/></>;
}
export function AnalysisView({compact=false}:{compact?:boolean}){
  const {data}=usePricing();const [group,setGroup]=useState<'all'|SegmentCode>('all'),[counts,setCounts]=useState(false);if(!data)return null;const a=data.analysis;
  const view=group==='all'?a:a.groupAnalyses.find(g=>g.code===group)!;
  if(!a.summary.dealsCount)return <section className="panel"><h2>Нет данных для анализа</h2><p>Выберите другой пакет или период либо добавьте сделку.</p></section>;
  return <section className="panel"><div className="section-heading"><h2>Реакция на цену</h2>{compact&&<Link to="/analytics">Подробнее →</Link>}</div>{!compact&&<div className="filters"><label>Группа для анализа<select value={group} onChange={e=>setGroup(e.target.value as 'all'|SegmentCode)}><option value="all">Все клиенты</option>{segmentCodes.map(code=><option key={code} value={code}>{segmentNames[code]}</option>)}</select></label><label>Показатель графика<select value={counts?'counts':'rates'} onChange={e=>setCounts(e.target.value==='counts')}><option value="rates">Доли покупок и отказов</option><option value="counts">Количество покупок и отказов</option></select></label></div>}
    {view.summary.dealsCount?<><Chart bins={view.priceBins} counts={counts}/><p>{view.refusalCountIncreaseFromMinor===null?'Рост количества отказов между соседними диапазонами пока не обнаружен.':`Количество отказов начинает расти от ${money(view.refusalCountIncreaseFromMinor)}.`}</p><p>{view.refusalIncreaseFromMinor===null?'Рост доли отказов между соседними диапазонами пока не обнаружен.':`Доля отказов растёт от ${money(view.refusalIncreaseFromMinor)}.`}</p></>:<p>В выбранной группе нет данных.</p>}
    <p className="muted">Оценки вероятности — наблюдаемые доли в выборке. Рост количества и рост доли отказов показаны отдельно. Для сигнала нужно минимум по две сделки в соседних диапазонах.</p>
    {!compact&&<div className="table-wrap"><table><thead><tr><th>Диапазон цены</th><th>Сделки</th><th>Покупки</th><th>Отказы</th><th>Вероятность покупки, оценка</th></tr></thead><tbody>{view.priceBins.map(b=><tr key={b.index}><td>{money(b.fromMinor)} — {money(b.toMinor)} {b.upperInclusive?'(включительно)':'(верхняя граница исключена)'}</td><td>{b.dealsCount}</td><td>{b.purchasesCount}</td><td>{b.refusalsCount}</td><td>{percent(b.purchaseRate)}</td></tr>)}</tbody></table></div>}
  </section>;
}
