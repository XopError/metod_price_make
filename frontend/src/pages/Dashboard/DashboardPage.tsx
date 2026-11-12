import {Link} from 'react-router-dom';
import {usePricing} from '../../app/Provider';
import {AnalysisView} from '../../components/AnalysisView';
import {SummaryMetrics} from '../../components/SummaryMetrics';
import {percent} from '../../shared/format';
import {segmentNames} from '../../domain/contracts';
import styles from './DashboardPage.module.css';

export function DashboardPage(){const {data}=usePricing();if(!data)return <h1>Обзор</h1>;const m=data.analysis.summary;return <><div className="section-heading"><div><h1>Обзор</h1><p className="muted">Предложения, результаты и реакция клиентов на цену</p></div><Link className="button primary" to="/deals">Добавить сделку</Link></div>
  <SummaryMetrics/><AnalysisView compact/><section className="panel"><div className="section-heading"><h2>Ценовая чувствительность</h2><Link to="/segments">Все клиенты →</Link></div><div className={styles.segmentList}>{data.analysis.segmentSummary.map(s=><div key={s.code}><span>{segmentNames[s.code]}</span><strong>{s.clientsCount}</strong><small>клиентов · {s.dealsCount} сделок</small></div>)}</div><p className="muted">Доля отказов: {percent(m.refusalRate)}. Неопределённый сегмент означает недостаток сопоставимых данных.</p></section></>;}
