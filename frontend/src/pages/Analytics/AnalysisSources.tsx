// Подключаем состояние, эффекты и типы React
import { useEffect, useState } from 'react';
// Подключаем доступ к общим данным приложения
import { usePricing } from '../../app/Provider';
// Подключаем типы и названия сущностей проекта
import type { Deal } from '../../domain/contracts';
// Подключаем форматирование рублей и процентов
import { money } from '../../shared/format';
// Подключаем проверки ввода и сообщения ошибок
import { message } from '../../domain/validation';
// Показываем исходные сделки выбранного расчёта
export function AnalysisSources() {
  // Получаем данные и действия приложения
  const { data, gateway } = usePricing();
  // Переменная: результат анализа
  const analysis = data?.analysis;
  // Состояние: выбранные записи
  const [rows, setRows] = useState<Deal[]>([]);
  // Состояние: сообщение об ошибке
  const [error, setError] = useState('');
  // Состояние: признак загрузки
  const [loading, setLoading] = useState(false);
  // Состояние: признак загрузки исходных сделок
  const [loaded, setLoaded] = useState(false);
  // Состояние: номер страницы
  const [page, setPage] = useState(0);
  // Запускаем действие при изменении зависимостей
  useEffect(() => {
    // Обновляем выбранные записи
    setRows([]);
    // Обновляем сообщение об ошибке
    setError('');
    // Обновляем признак загрузки исходных сделок
    setLoaded(false);
    // Обновляем номер страницы
    setPage(0);
  // Используем результат выражения
  }, [analysis?.id, gateway]);
  // Проверяем условие перед следующим действием
  if (!analysis) {
    // Пока ничего не выводим
    return null;
  // Завершаем текущий блок
  }
  // Переменная: имена клиентов по идентификаторам
  const names = new Map(data?.clients.map((client) => [client.id, client.displayName]));
  // Загружаем исходные записи
  async function load() {
    // Проверяем условие перед следующим действием
    if (!analysis) {
      // Заканчиваем функцию без результата
      return;
    // Завершаем текущий блок
    }
    // Обновляем признак загрузки
    setLoading(true);
    // Обновляем сообщение об ошибке
    setError('');
    // Выполняем операцию с обработкой ошибок
    try {
      // Переменная: полученный результат
      const result: Deal[] = [];
      // Обрабатываем записи последовательно
      for (let offset = 0; ; offset += 100) {
        // Переменная: ответ API
        const response = await gateway.analysisSources(analysis.id, { offset, limit: 100 });
        // Сверяем версии загруженных данных
        if (response.dataRevision !== analysis.dataRevision) {
          // Прерываем операцию с понятной ошибкой
          throw Error('Исходные данные изменились. Обновите анализ.');
        // Завершаем текущий блок
        }
        // Добавляем запись в результат
        result.push(...response.items);
        // Проверяем условие перед следующим действием
        if (offset + response.items.length >= response.total) {
          // Заканчиваем перебор записей
          break;
        // Завершаем текущий блок
        }
      // Завершаем текущий блок
      }
      // Переменная: ожидаемые исходные записи
      const expected = new Set(analysis.sourceDealIds);
      // Проверяем условие перед следующим действием
      if (result.length !== expected.size || result.some((deal) => !expected.has(deal.id))) {
        // Прерываем операцию с понятной ошибкой
        throw Error('Исходные сделки не совпали с расчётом. Обновите анализ.');
      // Завершаем текущий блок
      }
      // Обновляем выбранные записи
      setRows(result);
      // Обновляем признак загрузки исходных сделок
      setLoaded(true);
      // Обновляем номер страницы
      setPage(0);
    // Обрабатываем ошибку операции
    } catch (e) {
      // Обновляем сообщение об ошибке
      setError(e instanceof Error ? e.message : message(e));
    // Выполняем очистку при любом результате
    } finally {
      // Обновляем признак загрузки
      setLoading(false);
    // Завершаем текущий блок
    }
  // Завершаем текущий блок
  }
  // Скачиваем расчёт и его исходные данные
  function download() {
    // Переменная: адрес временного файла
    const url = URL.createObjectURL(
      // Продолжаем вычисление: адрес временного файла
      new Blob([JSON.stringify({ analysis, sourceDeals: rows }, null, 2)], { type: 'application/json' }),
    // Завершаем вызов или выражение
    );
    // Переменная: ссылка для скачивания
    const link = document.createElement('a');
    // Используем ссылка для скачивания
    link.href = url;
    // Используем ссылка для скачивания
    link.download = `analysis-${analysis!.id}.json`;
    // Используем ссылка для скачивания
    link.click();
    // Обновляем timeout
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  // Завершаем текущий блок
  }
  // Возвращаем результат текущей функции
  return (
    // Выводим раздел
    <section className="panel">
      {/* Выводим заголовок раздела */}
      <h2>На каких данных построен расчёт</h2>
      {/* Выводим пояснение */}
      <p>В расчёте {analysis.sourceDealIds.length} сделок. Дата расчёта:{' '}
        {/* Подставляем данные в интерфейс */}
        {new Date(analysis.computedAt).toLocaleString('ru-RU')}. Версия: {analysis.methodVersion}.</p>
      {/* Выводим кнопку */}
      <button disabled={loading} onClick={() => void load()}>
        {/* Подставляем данные в интерфейс */}
        {loading ? 'Загружаем…' : 'Показать исходные сделки'}
      {/* Завершаем кнопку */}
      </button>
      {/* Подставляем данные в интерфейс */}
      {error && (
        // Выводим пояснение
        <p role="alert" className="error">
          {/* Подставляем данные в интерфейс */}
          {error}
        {/* Завершаем пояснение */}
        </p>
      // Завершаем вызов или выражение
      )}
      {/* Подставляем данные в интерфейс */}
      {loaded && (
        // Объединяем элементы страницы
        <>
          {/* Выводим пояснение */}
          <p>
            {/* Выводим кнопку */}
            <button onClick={download}>Скачать расчёт и исходные сделки (JSON)</button>
          {/* Завершаем пояснение */}
          </p>
          {/* Выводим блок */}
          <div className="table-wrap">
            {/* Выводим таблицу */}
            <table>
              {/* Выводим заголовок таблицы */}
              <thead>
                {/* Выводим строку таблицы */}
                <tr>
                  {/* Выводим заголовок столбца */}
                  <th>ID сделки</th>
                  {/* Выводим заголовок столбца */}
                  <th>Клиент</th>
                  {/* Выводим заголовок столбца */}
                  <th>Цена</th>
                  {/* Выводим заголовок столбца */}
                  <th>Результат</th>
                  {/* Выводим заголовок столбца */}
                  <th>Дата</th>
                {/* Завершаем строку таблицы */}
                </tr>
              {/* Завершаем заголовок таблицы */}
              </thead>
              {/* Выводим строки таблицы */}
              <tbody>
                {/* Подставляем данные в интерфейс */}
                {rows.slice(page * 50, (page + 1) * 50).map((deal) => (
                  // Выводим строку таблицы
                  <tr key={deal.id}>
                    {/* Выводим ячейку */}
                    <td>{deal.id}</td>
                    {/* Выводим ячейку */}
                    <td>{names.get(deal.clientId) || deal.clientId}</td>
                    {/* Выводим ячейку */}
                    <td>{money(deal.priceMinor)}</td>
                    {/* Выводим ячейку */}
                    <td>{deal.outcome === 'purchase' ? 'Покупка' : 'Отказ'}</td>
                    {/* Выводим ячейку */}
                    <td>{deal.occurredOn}</td>
                  {/* Завершаем строку таблицы */}
                  </tr>
                // Завершаем вызов или выражение
                ))}
              {/* Завершаем строки таблицы */}
              </tbody>
            {/* Завершаем таблицу */}
            </table>
          {/* Завершаем блок */}
          </div>
          {/* Выводим блок */}
          <div className="pagination">
            {/* Выводим текст */}
            <span>Всего: {rows.length}</span>
            {/* Выводим кнопку */}
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>Предыдущие</button>
            {/* Выводим кнопку */}
            <button disabled={(page + 1) * 50 >= rows.length} onClick={() => setPage(page + 1)}>Следующие</button>
          {/* Завершаем блок */}
          </div>
        {/* Завершаем блок интерфейса */}
        </>
      // Завершаем вызов или выражение
      )}
    {/* Завершаем раздел */}
    </section>
  // Завершаем вызов или выражение
  );
// Завершаем текущий блок
}
