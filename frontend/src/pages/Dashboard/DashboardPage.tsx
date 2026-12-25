// Подключаем навигацию между страницами
import { Link } from 'react-router-dom';
// Подключаем доступ к общим данным приложения
import { usePricing } from '../../app/Provider';
// Подключаем реакцию клиентов на цену
import { AnalysisView } from '../../components/AnalysisView';
// Подключаем карточки показателей
import { SummaryMetrics } from '../../components/SummaryMetrics';
// Подключаем форматирование рублей и процентов
import { percent } from '../../shared/format';
// Подключаем типы и названия сущностей проекта
import { segmentNames } from '../../domain/contracts';
// Подключаем стили этого компонента
import styles from './DashboardPage.module.css';
// Показываем обзор проекта
export function DashboardPage() {
  // Получаем данные и действия приложения
  const { data } = usePricing();
  // Ожидаем загрузки общих данных
  if (!data) {
    // Возвращаем результат текущей функции
    return <h1>Обзор</h1>;
  // Завершаем текущий блок
  }
  // Переменная: m
  const m = data.analysis.summary;
  // Возвращаем результат текущей функции
  return (
    // Объединяем элементы страницы
    <>
      {/* Выводим блок */}
      <div className="section-heading">
        {/* Выводим блок */}
        <div>
          {/* Выводим заголовок страницы */}
          <h1>Обзор</h1>
          {/* Выводим пояснение */}
          <p className="muted">Предложения, результаты и реакция клиентов на цену</p>
        {/* Завершаем блок */}
        </div>
        {/* Выводим ссылку на раздел */}
        <Link className="button primary" to="/deals">Добавить сделку</Link>
      {/* Завершаем блок */}
      </div>
      {/* Выводим карточки показателей */}
      <SummaryMetrics />
      {/* Выводим реакцию клиентов на цену */}
      <AnalysisView compact />
      {/* Выводим раздел */}
      <section className="panel">
        {/* Выводим блок */}
        <div className="section-heading">
          {/* Выводим заголовок раздела */}
          <h2>Ценовая чувствительность</h2>
          {/* Выводим ссылку на раздел */}
          <Link to="/segments">Все клиенты →</Link>
        {/* Завершаем блок */}
        </div>
        {/* Выводим блок */}
        <div className={styles.segmentList}>
          {/* Подставляем данные в интерфейс */}
          {data.analysis.segmentSummary.map((segment) => (
            // Выводим блок
            <div key={segment.code}>
              {/* Выводим текст */}
              <span>{segmentNames[segment.code]}</span>
              {/* Выводим значение показателя */}
              <strong>{segment.clientsCount}</strong>
              {/* Выводим уточнение */}
              <small>клиентов · {segment.dealsCount} сделок</small>
            {/* Завершаем блок */}
            </div>
          // Завершаем вызов или выражение
          ))}
        {/* Завершаем блок */}
        </div>
        {/* Выводим пояснение */}
        <p className="muted">Доля отказов: {percent(m.refusalRate)}. Неопределённый сегмент означает недостаток сопоставимых данных.</p>
      {/* Завершаем раздел */}
      </section>
    {/* Завершаем блок интерфейса */}
    </>
  // Завершаем вызов или выражение
  );
// Завершаем текущий блок
}
