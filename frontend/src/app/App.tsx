// Подключаем React, навигацию, общие данные и страницы.
import { useState, type FormEvent } from 'react';
import { NavLink, Route, Routes, Link } from 'react-router-dom';
import { usePricing } from './Provider';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { DealsPage } from '../pages/Deals/DealsPage';
import { AnalyticsPage } from '../pages/Analytics/AnalyticsPage';
import { SegmentsPage } from '../pages/Segments/SegmentsPage';

export default function App() {
  // Получаем общие данные. В состоянии ниже храним значения полей формы.
  const { mode, setMode, scope, setScope, data, loading, error, refresh } = usePricing();
  const [product, setProduct] = useState(scope.productKey);
  const [term, setTerm] = useState(String(scope.termMonths));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [scopeError, setScopeError] = useState('');

  // При отправке формы проверяем срок и даты, затем применяем параметры выборки.
  function apply(e: FormEvent) {
    e.preventDefault();
    if (
      !Number.isInteger(Number(term)) ||
      Number(term) < 1 ||
      Number(term) > 120 ||
      (from && to && from > to)
    ) {
      setScopeError('Проверьте срок и границы периода');
      return;
    }
    setScopeError('');
    setScope({
      productKey: product,
      termMonths: Number(term),
      currency: 'RUB',
      ...(from ? { dateFrom: from } : {}),
      ...(to ? { dateTo: to } : {}),
    });
  }

  return (
    <>
      {/* Шапка: название сайта и выбор между демо и серверными данными. */}
      <header className="top">
        <Link to="/" className="brand">Методика ценообразования</Link>
        <label className="mode">Источник данных
          <select value={mode} onChange={(e) => setMode(e.target.value as 'demo' | 'api')}>
            <option value="demo">Демо</option>
            <option value="api">Сервер</option>
          </select>
        </label>
      </header>

      {/* Создаём ссылки разделов из списка адресов и названий. */}
      <nav aria-label="Разделы">
        {[
          ['/', 'Обзор'],
          ['/deals', 'Сделки'],
          ['/analytics', 'Аналитика'],
          ['/segments', 'Сегменты'],
        ].map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
        ))}
      </nav>

      <main>
        {/* Объясняем, где хранятся данные выбранного режима. */}
        <div className="notice">
          {mode === 'demo'
            ? 'Демо: синтетические данные в памяти. После перезагрузки изменения сбрасываются.'
            : 'Сервер: данные сохраняются в базе. Стенд предназначен для синтетических данных.'}
        </div>

        {/* Общие параметры анализа: пакет, срок и необязательный период. */}
        <form className="panel scope filters" onSubmit={apply}>
          <label>Пакет
            <select value={product} onChange={(e) => setProduct(e.target.value)}>
              {(data?.products || [
                { key: 'service-package-a', name: 'Пакет услуг A' },
                { key: 'service-package-b', name: 'Пакет услуг B' },
              ]).map((product) => (
                <option key={product.key} value={product.key}>{product.name}</option>
              ))}
            </select>
          </label>
          <label>Срок, мес.
            <input type="number" min={1} max={120} required value={term}
              onChange={(e) => setTerm(e.target.value)} />
          </label>
          <label>Период с
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>Период по
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="submit">Показать</button>
          <button type="button" onClick={() => void refresh()}>Обновить</button>
        </form>

        {/* Показываем ошибки и загрузку; при ошибке запроса предлагаем повторить его. */}
        {scopeError && <p className="error" role="alert">{scopeError}</p>}
        {loading && <p role="status">Загружаем данные…</p>}
        {error && (
          <section className="panel">
            <p role="alert" className="error">{error}</p>
            <button onClick={() => void refresh()}>Повторить запрос</button>
          </section>
        )}

        {/* Выбираем страницу по адресу. При смене режима сбрасываем состояние страницы сделок. */}
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/deals" element={<DealsPage key={mode} />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/segments" element={<SegmentsPage />} />
          <Route path="*" element={<p>Страница не найдена. <Link to="/">Перейти к обзору</Link></p>} />
        </Routes>

        {/* Указываем версию исходных данных, методику и ограничение интерпретации оценок. */}
        <footer>
          {data
            ? `Ревизия ${data.analysis.dataRevision} · Методика ${data.analysis.methodVersion}`
            : 'Методика empirical-v2'}{' '}· Оценки по наблюдаемым данным; методика требует согласования с заказчиком
        </footer>
      </main>
    </>
  );
}
