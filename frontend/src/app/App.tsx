// Подключаем навигацию, общие данные, форму и страницы.
import { NavLink, Route, Routes, Link } from 'react-router-dom';
import { usePricing } from './Provider';
import { ScopeForm } from '../components/ScopeForm';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { DealsPage } from '../pages/Deals/DealsPage';
import { AnalyticsPage } from '../pages/Analytics/AnalyticsPage';
import { SegmentsPage } from '../pages/Segments/SegmentsPage';

export default function App() {
  // Получаем источник данных, состояние загрузки и действия приложения.
  const { mode, setMode, data, loading, error, refresh } = usePricing();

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

        {/* Форма сама хранит поля, проверяет ввод и применяет параметры анализа. */}
        <ScopeForm />

        {/* Показываем ошибки и загрузку; при ошибке запроса предлагаем повторить его. */}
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
