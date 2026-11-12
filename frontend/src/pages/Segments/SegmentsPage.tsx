import {usePricing} from '../../app/Provider';
import {segmentNames} from '../../domain/contracts';
import {money,percent} from '../../shared/format';
import styles from './SegmentsPage.module.css';

const reasons:Record<string,string>={too_few_deals:'Меньше 6 сделок',single_price:'Все предложения по одной цене',too_few_extreme_bin_deals:'Мало наблюдений по низким или высоким ценам',non_monotonic:'Доля покупок при высокой цене больше'};
export function SegmentsPage(){
  const {data}=usePricing(),names=new Map(data?.clients.map(c=>[c.id,c.displayName]));
  return <><h1>Сегменты клиентов</h1><p className="muted">Вероятность покупки оценивается долей согласий в наблюдавшихся предложениях. Чувствительность — падение этой доли при переходе от низкой цены к высокой. Один клиент показан один раз.</p>
    <section className="panel"><div className="table-wrap"><table><thead><tr><th>Клиент</th><th>Чувствительность</th><th>Вероятность покупки, оценка</th><th>Снижение при росте цены</th><th>Сделки</th><th>Пояснение и диапазоны</th></tr></thead><tbody>{data?.analysis.segments.map(s=><tr key={s.clientId}><td>{names.get(s.clientId)||s.clientId}</td><td>{segmentNames[s.code]}</td><td>{percent(s.purchaseProbability??null)}</td><td>{s.score===null?'Нет данных':(s.score*100).toLocaleString('ru-RU',{maximumFractionDigits:1})+' п.п.'}</td><td>{s.dealsCount}</td><td>{s.reason?reasons[s.reason]:'Разница вероятностей покупки при низкой и высокой цене'}<details className={styles.priceDetails}><summary>Вероятность по ценам</summary><table><thead><tr><th>Цена</th><th>Предложения</th><th>Покупки</th><th>Оценка вероятности</th></tr></thead><tbody>{s.priceProbabilities?.map(b=><tr key={b.index}><td>{money(b.fromMinor)} — {money(b.toMinor)}</td><td>{b.dealsCount}</td><td>{b.purchasesCount}</td><td>{percent(b.purchaseRate)}</td></tr>)}</tbody></table></details></td></tr>)}</tbody></table></div>{data&&!data.analysis.segments.length&&<p>Клиентов со сделками в этой выборке нет.</p>}</section></>;
}

