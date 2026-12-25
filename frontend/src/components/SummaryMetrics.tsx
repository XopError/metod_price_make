// Подключаем доступ к общим данным приложения
import { usePricing } from '../app/Provider';
// Подключаем форматирование рублей и процентов
import { money, percent } from '../shared/format';
// Показываем карточки показателей
export function SummaryMetrics() {
  // Получаем данные и действия приложения
  const { data } = usePricing();
  // Ожидаем загрузки общих данных
  if (!data) {
    // Пока ничего не выводим
    return null;
  // Завершаем текущий блок
  }
  // Переменная: основные показатели
  const summary = data.analysis.summary;
  // Переменная: карточки показателей
  const cards = [
    // Продолжаем вычисление: карточки показателей
    { name: 'Клиенты всего', value: data.clients.length },
    // Продолжаем вычисление: карточки показателей
    { name: 'Клиенты в выборке', value: summary.clientsCount },
    // Продолжаем вычисление: карточки показателей
    { name: 'Всего сделок', value: summary.dealsCount },
    // Продолжаем вычисление: карточки показателей
    { name: 'Средняя цена', value: money(summary.averagePriceMinor) },
    // Продолжаем вычисление: карточки показателей
    { name: 'Покупки', value: summary.purchasesCount },
    // Продолжаем вычисление: карточки показателей
    { name: 'Отказы', value: summary.refusalsCount },
    // Продолжаем вычисление: карточки показателей
    { name: 'Доля покупок', value: percent(summary.purchaseRate) },
    // Продолжаем вычисление: карточки показателей
    { name: 'Доля отказов', value: percent(summary.refusalRate) },
  // Завершаем список
  ];
  // Возвращаем результат текущей функции
  return (
    // Выводим блок
    <div className="metrics">
      {/* Подставляем данные в интерфейс */}
      {cards.map((card) => (
        // Выводим раздел
        <section className="metric" key={card.name}>
          {/* Выводим текст */}
          <span>{card.name}</span>
          {/* Выводим значение показателя */}
          <strong>{card.value}</strong>
        {/* Завершаем раздел */}
        </section>
      // Завершаем вызов или выражение
      ))}
    {/* Завершаем блок */}
    </div>
  // Завершаем вызов или выражение
  );
// Завершаем текущий блок
}
