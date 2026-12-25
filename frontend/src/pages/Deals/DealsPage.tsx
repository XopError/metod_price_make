// Подключаем состояние, эффекты и типы React
import { useState, type FormEvent } from 'react';
// Подключаем доступ к общим данным приложения
import { usePricing } from '../../app/Provider';
// Подключаем типы и названия сущностей проекта
import { segmentCodes, segmentNames, type Deal, type DealQuery, type DealSort } from '../../domain/contracts';
// Подключаем проверки ввода и сообщения ошибок
import { message, moneyInput } from '../../domain/validation';
// Подключаем форматирование рублей и процентов
import { money } from '../../shared/format';
// Подключаем форму создания или изменения сделки
import { DealForm } from './DealForm';
// Подключаем версии сделки
import { DealHistory } from './DealHistory';
// Подключаем стили этого компонента
import styles from './DealsPage.module.css';
// Показываем таблицу и управление сделками
export function DealsPage() {
  // Получаем данные и действия приложения
  const { data, scope, filters, setFilters, deleteDeal } = usePricing();
  // Храним введённое имя; поиск применится после отправки формы
  const [search, setSearch] = useState('');
  // Храним выбранный результат: покупку, отказ или пустое значение
  const [outcome, setOutcome] = useState('');
  // Состояние: сегмент клиента
  const [segment, setSegment] = useState('');
  // Храним нижнюю границу, введённую в поле формы
  const [from, setFrom] = useState('');
  // Храним верхнюю границу, введённую в поле формы
  const [to, setTo] = useState('');
  // Храним текст ошибки, чтобы показать причину неудачной операции
  const [error, setError] = useState('');
  // Храним сделку, значения которой нужно открыть в форме редактирования
  const [editing, setEditing] = useState<Deal>();
  // Храним сделку, удаление которой пользователь должен подтвердить
  const [deleting, setDeleting] = useState<Deal>();
  // Состояние: история сделки
  const [history, setHistory] = useState<string>();
  // Храним признак сохранения, чтобы временно заблокировать кнопки
  const [busy, setBusy] = useState(false);
  // Состояние: уведомление о результате
  const [notice, setNotice] = useState('');
  // Применяем значения полей
  function apply(e: FormEvent) {
    // Отменяем стандартную отправку формы, чтобы страница не перезагрузилась
    e.preventDefault();
    // Выполняем операцию; возможную ошибку обработаем в catch
    try {
      // Переменная: нижняя граница цены
      const minimumPrice = from ? moneyInput(from) : undefined;
      // Переменная: верхняя граница цены
      const maximumPrice = to ? moneyInput(to) : undefined;
      // Проверяем условие перед следующим действием
      if (minimumPrice !== undefined && maximumPrice !== undefined && minimumPrice > maximumPrice) {
        // Прерываем операцию с понятной ошибкой
        throw Error('Минимальная цена больше максимальной');
      } // Завершаем текущий блок
      // Обновляем применённые фильтры
      setFilters({
        // Добавляем ранее подготовленные поля
        ...filters,
        // Поле: поиск по имени клиента
        search: search.trim(),
        // Поле: покупка или отказ
        outcome: outcome ? (outcome as DealQuery['outcome']) : undefined,
        // Поле: фильтр по сегменту
        segmentCode: segment ? (segment as DealQuery['segmentCode']) : undefined,
        // Поле: минимальная цена в копейках
        priceFromMinor: minimumPrice,
        // Поле: максимальная цена в копейках
        priceToMinor: maximumPrice,
        // Поле: число пропускаемых записей
        offset: 0,
      }); // Завершаем текущий блок
      // Очищаем предыдущую ошибку перед новой попыткой
      setError('');
    // Перехватываем ошибку, чтобы показать сообщение и сохранить работу страницы
    } catch (e) {
      // Обновляем сообщение об ошибке
      setError(message(e));
    } // Завершаем текущий блок
  } // Завершаем текущий блок
  // Подтверждаем удаление выбранной сделки
  async function confirmDelete() {
    // Проверяем условие перед следующим действием
    if (!deleting || busy) return;
    // Блокируем кнопки на время сохранения данных
    setBusy(true);
    // Очищаем предыдущую ошибку перед новой попыткой
    setError('');
    // Выполняем операцию; возможную ошибку обработаем в catch
    try {
      // Ждём завершения операции
      await deleteDeal(deleting);
      // Обновляем история сделки
      setHistory(deleting.id);
      // Обновляем сделка для удаления
      setDeleting(undefined);
      // Обновляем уведомление о результате
      setNotice('Сделка удалена из текущих расчётов. История сохранена.');
      // Обновляем применённые фильтры
      setFilters({ ...filters, offset: 0 });
    // Перехватываем ошибку, чтобы показать сообщение и сохранить работу страницы
    } catch (e) {
      // Обновляем сообщение об ошибке
      setError(message(e));
    // Выполняем очистку после операции независимо от её результата
    } finally {
      // Снова разрешаем нажатия после завершения операции
      setBusy(false);
    } // Завершаем текущий блок
  } // Завершаем текущий блок
  // Переменная: имена клиентов по идентификаторам
  const names = new Map(data?.clients.map((client) => [client.id, client.displayName]));
  // Переменная: список пакетов
  const products = new Map(data?.products.map((product) => [product.key, product.name]));
  // Возвращаем результат текущей функции
  return (
    // Объединяем элементы страницы
    <>
      {/* Выводим заголовок страницы */}
      <h1>Сделки</h1>
      {/* Выводим форму создания или изменения сделки */}
      <DealForm
        // Задаём устойчивый ключ элемента списка
        key={editing?.id || scope.productKey + ':' + scope.termMonths}
        // Передаём редактируемую сделку
        editing={editing}
        // Обрабатываем успешное сохранение
        onSaved={() => {
          // Обрабатываем успешное сохранение
          setEditing(undefined);
          // Обрабатываем успешное сохранение
          setNotice('Сделка изменена. Показатели обновлены.');
        // Обрабатываем успешное сохранение
        }}
        // Обрабатываем отмену
        onCancel={() => setEditing(undefined)}
      // Завершаем настройки элемента
      />
      {/* Подставляем данные в интерфейс */}
      {notice && (
        // Выводим пояснение
        <p role="status" className="success">
          {/* Подставляем данные в интерфейс */}
          {notice}
        {/* Завершаем пояснение */}</p>
      // Завершаем вызов или выражение
      )}
      {/* Подставляем данные в интерфейс */}
      {deleting && (
        // Выводим раздел
        <section className="panel" role="alertdialog" aria-label="Удаление сделки">
          {/* Выводим заголовок раздела */}
          <h2>Удалить сделку?</h2>
          {/* Выводим пояснение */}
          <p>
            {/* Подставляем данные в интерфейс */}
            {names.get(deleting.clientId)} · {money(deleting.priceMinor)} · {deleting.occurredOn}. Запись будет исключена из аналитики; её история сохранится.</p>
          {/* Выводим блок */}
          <div className={styles.inline}>
            {/* Выводим кнопку */}
            <button disabled={busy} onClick={() => void confirmDelete()}>Подтвердить удаление</button>
            {/* Выводим кнопку */}
            <button disabled={busy} onClick={() => setDeleting(undefined)}>Отменить удаление</button>
          {/* Завершаем блок */}</div>
        {/* Завершаем раздел */}</section>
      // Завершаем вызов или выражение
      )}
      {/* Подставляем данные в интерфейс */}
      {history && <DealHistory key={history} id={history} onClose={() => setHistory(undefined)} />}
      {/* Выводим раздел */}
      <section className="panel">
        {/* Выводим заголовок раздела */}
        <h2>История предложений</h2>
        {/* Выводим форму */}
        <form className="filters" onSubmit={apply}>
          {/* Выводим подпись поля */}
          <label>Поиск клиента<input value={search} onChange={(e) => setSearch(e.target.value)} />
          {/* Завершаем подпись поля */}</label>
          {/* Выводим подпись поля */}
          <label>Исход<select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              {/* Выводим вариант выбора */}
              <option value="">Все исходы</option>
              {/* Выводим вариант выбора */}
              <option value="purchase">Покупка</option>
              {/* Выводим вариант выбора */}
              <option value="refusal">Отказ</option>
            {/* Завершаем список выбора */}</select>
          {/* Завершаем подпись поля */}</label>
          {/* Выводим подпись поля */}
          <label>Сегмент<select value={segment} onChange={(e) => setSegment(e.target.value)}>
              {/* Выводим вариант выбора */}
              <option value="">Все сегменты</option>
              {/* Подставляем данные в интерфейс */}
              {segmentCodes.map((segment) => (
                // Выводим вариант выбора
                <option key={segment} value={segment}>
                  {/* Подставляем данные в интерфейс */}
                  {segmentNames[segment]}
                {/* Завершаем вариант выбора */}</option>
              // Завершаем вызов или выражение
              ))}
            {/* Завершаем список выбора */}</select>
          {/* Завершаем подпись поля */}</label>
          {/* Выводим подпись поля */}
          <label>Цена от, ₽<input inputMode="decimal" value={from} onChange={(e) => setFrom(e.target.value)} />
          {/* Завершаем подпись поля */}</label>
          {/* Выводим подпись поля */}
          <label>Цена до, ₽<input inputMode="decimal" value={to} onChange={(e) => setTo(e.target.value)} />
          {/* Завершаем подпись поля */}</label>
          {/* Выводим кнопку */}
          <button type="submit">Применить</button>
          {/* Выводим кнопку */}
          <button
            // Задаём тип поля или кнопки
            type="button"
            // Назначаем действие по нажатию
            onClick={() => {
              // Назначаем действие по нажатию
              setSearch('');
              // Назначаем действие по нажатию
              setOutcome('');
              // Назначаем действие по нажатию
              setSegment('');
              // Назначаем действие по нажатию
              setFrom('');
              // Назначаем действие по нажатию
              setTo('');
              // Очищаем предыдущую ошибку перед новой попыткой
              setError('');
              // Назначаем действие по нажатию
              setFilters({});
            // Назначаем действие по нажатию
            }}
          // Сравниваем значения для текущего условия
          >Сбросить</button>
        {/* Завершаем форму */}</form>
        {/* Подставляем данные в интерфейс */}
        {error && (
          // Выводим пояснение
          <p role="alert" className="error">
            {/* Подставляем данные в интерфейс */}
            {error}
          {/* Завершаем пояснение */}</p>
        // Завершаем вызов или выражение
        )}
        {/* Выводим блок */}
        <div className="filters">
          {/* Выводим подпись поля */}
          <label>Сортировать сделки<select
              // Связываем значение с состоянием
              value={filters.sortBy ?? 'occurredOn'}
              // Обновляем состояние при вводе
              onChange={(e) => setFilters({ ...filters, sortBy: e.target.value as DealSort, offset: 0 })}
            // Завершаем настройки элемента
            >
              {/* Выводим вариант выбора */}
              <option value="occurredOn">По дате сделки</option>
              {/* Выводим вариант выбора */}
              <option value="createdAt">По времени добавления</option>
              {/* Выводим вариант выбора */}
              <option value="priceMinor">По цене</option>
              {/* Выводим вариант выбора */}
              <option value="client">По клиенту</option>
              {/* Выводим вариант выбора */}
              <option value="outcome">По результату</option>
            {/* Завершаем список выбора */}</select>
          {/* Завершаем подпись поля */}</label>
          {/* Выводим подпись поля */}
          <label>Порядок сделок<select
              // Связываем значение с состоянием
              value={filters.direction ?? 'desc'}
              // Обновляем состояние при вводе
              onChange={(e) =>
                // Обновляем состояние при вводе
                setFilters({ ...filters, direction: e.target.value as 'asc' | 'desc', offset: 0 })
              // Обновляем состояние при вводе
              }
            // Завершаем настройки элемента
            >
              {/* Выводим вариант выбора */}
              <option value="desc">По убыванию</option>
              {/* Выводим вариант выбора */}
              <option value="asc">По возрастанию</option>
            {/* Завершаем список выбора */}</select>
          {/* Завершаем подпись поля */}</label>
        {/* Завершаем блок */}</div>
        {/* Выводим блок */}
        <div className="table-wrap">
          {/* Выводим таблицу */}
          <table>
            {/* Выводим заголовок таблицы */}
            <thead>
              {/* Выводим строку таблицы */}
              <tr>
                {/* Выводим заголовок столбца */}
                <th>Клиент</th>
                {/* Выводим заголовок столбца */}
                <th>Цена</th>
                {/* Выводим заголовок столбца */}
                <th>Результат</th>
                {/* Выводим заголовок столбца */}
                <th>Дата</th>
                {/* Выводим заголовок столбца */}
                <th>Пакет / срок</th>
                {/* Выводим заголовок столбца */}
                <th>Комментарий</th>
                {/* Выводим заголовок столбца */}
                <th>Действия</th>
              {/* Завершаем строку таблицы */}</tr>
            {/* Завершаем заголовок таблицы */}</thead>
            {/* Выводим строки таблицы */}
            <tbody>
              {/* Подставляем данные в интерфейс */}
              {data?.deals.items.map((deal) => (
                // Выводим строку таблицы
                <tr key={deal.id}>
                  {/* Выводим ячейку */}
                  <td>{names.get(deal.clientId) || deal.clientId}</td>
                  {/* Выводим ячейку */}
                  <td>{money(deal.priceMinor)}</td>
                  {/* Выводим ячейку */}
                  <td>{deal.outcome === 'purchase' ? 'Покупка' : 'Отказ'}</td>
                  {/* Выводим ячейку */}
                  <td>{deal.occurredOn}</td>
                  {/* Выводим ячейку */}
                  <td>
                    {/* Подставляем данные в интерфейс */}
                    {products.get(deal.productKey)} · {deal.termMonths} мес.</td>
                  {/* Выводим ячейку */}
                  <td>{deal.comment || '—'}</td>
                  {/* Выводим ячейку */}
                  <td>
                    {/* Выводим блок */}
                    <div className={styles.rowActions}>
                      {/* Выводим кнопку */}
                      <button
                        // Назначаем действие по нажатию
                        onClick={() => {
                          // Назначаем действие по нажатию
                          setEditing(deal);
                          // Назначаем действие по нажатию
                          setNotice('');
                        // Назначаем действие по нажатию
                        }}
                      // Сравниваем значения для текущего условия
                      >Изменить</button>
                      {/* Выводим кнопку */}
                      <button
                        // Назначаем действие по нажатию
                        onClick={() => {
                          // Назначаем действие по нажатию
                          setDeleting(deal);
                          // Назначаем действие по нажатию
                          setNotice('');
                        // Назначаем действие по нажатию
                        }}
                      // Сравниваем значения для текущего условия
                      >Удалить</button>
                      {/* Выводим кнопку */}
                      <button onClick={() => setHistory(deal.id)}>История</button>
                    {/* Завершаем блок */}</div>
                  {/* Завершаем ячейку */}</td>
                {/* Завершаем строку таблицы */}</tr>
              // Завершаем вызов или выражение
              ))}
            {/* Завершаем строки таблицы */}</tbody>
          {/* Завершаем таблицу */}</table>
        {/* Завершаем блок */}</div>
        {/* Подставляем данные в интерфейс */}
        {data && !data.deals.total && <p>По этим фильтрам сделок нет.</p>}
        {/* Выводим блок */}
        <div className="pagination">
          {/* Выводим текст */}
          <span>Найдено: {data?.deals.total ?? '—'} · По 10 на странице</span>
          {/* Выводим кнопку */}
          <button
            // Блокируем недоступное действие
            disabled={!data || (filters.offset || 0) === 0}
            // Назначаем действие по нажатию
            onClick={() => setFilters({ ...filters, offset: Math.max(0, (filters.offset || 0) - 10) })}
          // Сравниваем значения для текущего условия
          >Назад</button>
          {/* Выводим кнопку */}
          <button
            // Блокируем недоступное действие
            disabled={!data || (filters.offset || 0) + 10 >= data.deals.total}
            // Назначаем действие по нажатию
            onClick={() => setFilters({ ...filters, offset: (filters.offset || 0) + 10 })}
          // Сравниваем значения для текущего условия
          >Далее</button>
        {/* Завершаем блок */}</div>
      {/* Завершаем раздел */}</section>
    {/* Завершаем блок интерфейса */}</>
  ); // Завершаем вызов или выражение
} // Завершаем текущий блок
