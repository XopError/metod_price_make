import {usePricing} from './Provider';
import {segmentNames} from './contracts';
import {percent} from './format';
const reasons:Record<string,string>={too_few_deals:'Меньше 6 сделок',single_price:'Все предложения по одной цене',too_few_extreme_bin_deals:'Мало наблюдений по низким или высоким ценам',non_monotonic:'Доля покупок при высокой цене больше'};
export function SegmentsPage(){
  const {data}=usePricing(),names=new Map(data?.clients.map(c=>[c.id,c.displayName]));
  return <><h1>Сегменты клиентов</h1><p className="muted">Ценовая чувствительность по выбранному пакету, сроку и периоду. Правило demo-v1 требует согласования с заказчиком.</p>
  <section className="panel"><div className="table-wrap"><table><thead><tr><th>Клиент</th><th>Чувствительность</th><th>Score</th><th>Сделки</th><th>Пояснение</th></tr></thead><tbody>{data?.analysis.segments.map(s=><tr key={s.clientId}><td>{names.get(s.clientId)||s.clientId}</td><td>{segmentNames[s.code]}</td><td>{s.score===null?'—':percent(s.score)}</td><td>{s.dealsCount}</td><td>{s.reason?reasons[s.reason]:'Разница долей покупок при низкой и высокой цене'}</td></tr>)}</tbody></table></div>{data&&!data.analysis.segments.length&&<p>Клиентов со сделками в этой выборке нет.</p>}</section></>;
}
