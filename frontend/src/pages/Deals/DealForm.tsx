// Подключаем состояние, эффекты и типы React
import { useRef, useState, type FormEvent } from 'react';
// Подключаем доступ к общим данным приложения
import { usePricing } from '../../app/Provider';
// Подключаем типы и названия сущностей проекта
import type { Deal, DealCreate } from '../../domain/contracts';
// Подключаем проверки ввода и сообщения ошибок
import { businessDate, message, moneyInput } from '../../domain/validation';
// Подключаем стили этого компонента
import styles from './DealsPage.module.css';
// Показываем форму создания или изменения сделки
export function DealForm({
  // Получаем параметр: редактируемая сделка
  editing,
  // Получаем параметр: обработчик успешного сохранения
  onSaved,
  // Получаем параметр: обработчик отмены
  onCancel,
// Описываем типы переданных параметров
}: {
  // Поле: редактируемая сделка
  editing?: Deal;
  // Поле: обработчик успешного сохранения
  onSaved?: () => void;
  // Поле: обработчик отмены
  onCancel?: () => void;
// Начинаем тело функции
}) {
  // Получаем данные и действия приложения
  const { data, scope, createClient, createDeal, updateDeal } = usePricing();
  // Храним id выбранного клиента, чтобы связать его с сохраняемой сделкой
  const [clientId, setClientId] = useState(editing?.clientId || '');
  // Храним имя нового клиента до нажатия кнопки создания
  const [newClient, setNewClient] = useState('');
  // Храним цену как текст; перед отправкой преобразуем рубли в копейки
  const [price, setPrice] = useState(editing ? (editing.priceMinor / 100).toFixed(2) : '');
  // Храним выбранный результат: покупку, отказ или пустое значение
  const [outcome, setOutcome] = useState<DealCreate['outcome'] | ''>(editing?.outcome || '');
  // Храним дату, указанную для создаваемой или редактируемой сделки
  const [date, setDate] = useState(editing?.occurredOn || businessDate());
  // Храним комментарий, который пользователь вводит в форму
  const [comment, setComment] = useState(editing?.comment || '');
  // Храним текст ошибки, чтобы показать причину неудачной операции
  const [error, setError] = useState('');
  // Храним подтверждение, которое появляется после успешного сохранения
  const [success, setSuccess] = useState('');
  // Храним признак сохранения, чтобы временно заблокировать кнопки
  const [busy, setBusy] = useState(false);
  // Состояние: пакет услуг
  const [product, setProduct] = useState(editing?.productKey || scope.productKey);
  // Состояние: срок из поля ввода
  const [term, setTerm] = useState(String(editing?.termMonths || scope.termMonths));
  // Ссылка между рендерами: ключ повторной отправки, защищающий от создания одинаковых сделок
  const key = useRef<{
    // Поле: данные действия или запроса
    payload: string;
    // Поле: идентификатор записи
    id: string;
  // Завершаем описание или список параметров
  } | null>(null);
  // Ссылка между рендерами: признак уже запущенной операции, защищающий от двойного нажатия
  const pending = useRef(false);
  // Выполняем сохранение с общей блокировкой кнопок и обработкой ошибок
  async function saveWithStatus(action: () => Promise<void>) {
    // Пропускаем повторное нажатие, пока выполняется предыдущая операция
    if (pending.current) return;
    // Не допускаем второй запрос, пока первый ещё выполняется
    pending.current = true;
    // Блокируем кнопки на время сохранения данных
    setBusy(true);
    // Очищаем предыдущую ошибку перед новой попыткой
    setError('');
    // Выполняем операцию; возможную ошибку обработаем в catch
    try {
      // Запускаем переданное действие и ждём завершения сохранения
      await action();
    // Перехватываем ошибку, чтобы показать сообщение и сохранить работу страницы
    } catch (e) {
      // Обновляем сообщение об ошибке
      setError(message(e));
    // Выполняем очистку после операции независимо от её результата
    } finally {
      // Снимаем защиту от повторного нажатия после завершения запроса
      pending.current = false;
      // Снова разрешаем нажатия после завершения операции
      setBusy(false);
    } // Завершаем текущий блок
  } // Завершаем текущий блок
  // Создаём нового клиента
  async function addClient() {
    // Ждём завершения операции
    await saveWithStatus(async () => {
      // Переменная: клиент
      const client = await createClient(newClient);
      // Обновляем идентификатор клиента
      setClientId(client.id);
      // Обновляем имя нового клиента
      setNewClient('');
    }); // Завершаем текущий блок
  } // Завершаем текущий блок
  // Собираем поля формы и сохраняем новую или редактируемую сделку
  async function submit(event: FormEvent) {
    // Отменяем стандартную отправку формы, чтобы страница не перезагрузилась
    event.preventDefault();
    // Ждём завершения операции
    await saveWithStatus(async () => {
      // Убираем старое подтверждение перед следующим сохранением
      setSuccess('');
      // Проверяем условие перед следующим действием
      if (!clientId || !outcome) throw Error('Выберите клиента и результат сделки');
      // Переменная: входные данные
      const input: DealCreate = {
        // Поле: идентификатор клиента
        clientId,
        // Поле: код пакета
        productKey: editing ? product : scope.productKey,
        // Поле: срок в месяцах
        termMonths: editing ? Number(term) : scope.termMonths,
        // Поле: валюта
        currency: 'RUB',
        // Поле: цена в целых копейках, чтобы сохранять точность денежных расчётов
        priceMinor: moneyInput(price),
        // Поле: покупка или отказ
        outcome,
        // Поле: дата сделки
        occurredOn: date,
        // Поле: комментарий к сделке
        comment: comment.trim(),
      }; // Завершаем текущий блок
      // Проверяем условие перед следующим действием
      if (editing) {
        // Ждём завершения операции
        await updateDeal(editing, input);
        // Используем обработчик успешного сохранения
        onSaved?.();
      // Обрабатываем оставшийся вариант
      } else {
        // Запоминаем поля отправки, чтобы повторить тот же запрос при сбое
        const payload = JSON.stringify(input);
        // Проверяем условие перед следующим действием
        if (key.current?.payload !== payload) {
          // Создаём ключ, который сервер использует для защиты от повторной записи
          key.current = { payload, id: crypto.randomUUID() };
        } // Завершаем текущий блок
        // Ждём завершения операции
        await createDeal(input, key.current.id);
        // После успеха очищаем ключ; следующая сделка получит новый
        key.current = null;
        // Обновляем цена в рублях
        setPrice('');
        // Обновляем покупка или отказ
        setOutcome('');
        // Обновляем комментарий к сделке
        setComment('');
        // Обновляем сообщение об успехе
        setSuccess('Сделка сохранена. Показатели обновлены.');
      } // Завершаем текущий блок
    }); // Завершаем текущий блок
  } // Завершаем текущий блок
  // Возвращаем результат текущей функции
  return (
    // Выводим раздел
    <section className="panel">
      {/* Выводим заголовок раздела */}
      <h2>{editing ? 'Редактирование сделки' : 'Новая сделка'}</h2>
      {/* Выводим пояснение */}
      <p className="muted">
        {/* Подставляем данные в интерфейс */}
        {editing
          // Выбираем значение при выполнении условия
          ? 'Изменения сохранятся в истории. Показатели будут пересчитаны.'
          // Выбираем значение для оставшегося варианта
          : 'Пакет и срок берутся из выбранной выше выборки.'}
      {/* Завершаем пояснение */}</p>
      {/* Выводим форму */}
      <form onSubmit={submit} className={styles.formGrid}>
        {/* Выводим подпись поля */}
        <label>Клиент<select required value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {/* Выводим вариант выбора */}
            <option value="">Выберите клиента</option>
            {/* Подставляем данные в интерфейс */}
            {data?.clients.map((client) => (
              // Выводим вариант выбора
              <option key={client.id} value={client.id}>
                {/* Подставляем данные в интерфейс */}
                {client.displayName}
              {/* Завершаем вариант выбора */}</option>
            // Завершаем вызов или выражение
            ))}
          {/* Завершаем список выбора */}</select>
        {/* Завершаем подпись поля */}</label>
        {/* Выводим подпись поля */}
        <label>Цена, ₽<input
            // Делаем поле обязательным
            required
            // Выбираем клавиатуру для ввода
            inputMode="decimal"
            // Показываем пример ввода
            placeholder="15000,00"
            // Связываем значение с состоянием
            value={price}
            // Обновляем состояние при вводе
            onChange={(e) => setPrice(e.target.value)}
          // Завершаем настройки элемента
          />
        {/* Завершаем подпись поля */}</label>
        {/* Выводим подпись поля */}
        <label>Результат<select required value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}>
            {/* Выводим вариант выбора */}
            <option value="">Выберите результат</option>
            {/* Выводим вариант выбора */}
            <option value="purchase">Покупка</option>
            {/* Выводим вариант выбора */}
            <option value="refusal">Отказ</option>
          {/* Завершаем список выбора */}</select>
        {/* Завершаем подпись поля */}</label>
        {/* Выводим подпись поля */}
        <label>Дата сделки<input
            // Делаем поле обязательным
            required
            // Задаём тип поля или кнопки
            type="date"
            // Ограничиваем максимальное значение
            max={businessDate()}
            // Связываем значение с состоянием
            value={date}
            // Обновляем состояние при вводе
            onChange={(e) => setDate(e.target.value)}
          // Завершаем настройки элемента
          />
        {/* Завершаем подпись поля */}</label>
        {/* Подставляем данные в интерфейс */}
        {editing && (
          // Объединяем элементы страницы
          <>
            {/* Выводим подпись поля */}
            <label>Пакет сделки<select value={product} onChange={(e) => setProduct(e.target.value)}>
                {/* Подставляем данные в интерфейс */}
                {data?.products.map((product) => (
                  // Выводим вариант выбора
                  <option key={product.key} value={product.key}>
                    {/* Подставляем данные в интерфейс */}
                    {product.name}
                  {/* Завершаем вариант выбора */}</option>
                // Завершаем вызов или выражение
                ))}
              {/* Завершаем список выбора */}</select>
            {/* Завершаем подпись поля */}</label>
            {/* Выводим подпись поля */}
            <label>Срок сделки, мес.<input
                // Делаем поле обязательным
                required
                // Задаём тип поля или кнопки
                type="number"
                // Ограничиваем минимальное значение
                min={1}
                // Ограничиваем максимальное значение
                max={120}
                // Связываем значение с состоянием
                value={term}
                // Обновляем состояние при вводе
                onChange={(e) => setTerm(e.target.value)}
              // Завершаем настройки элемента
              />
            {/* Завершаем подпись поля */}</label>
          {/* Завершаем блок интерфейса */}</>
        // Завершаем вызов или выражение
        )}
        {/* Выводим подпись поля */}
        <label className={styles.wide}>Комментарий<input maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
        {/* Завершаем подпись поля */}</label>
        {/* Выводим блок */}
        <div className={`${styles.wide} ${styles.inline}`}>
          {/* Выводим кнопку */}
          <button className="primary" disabled={busy || !data}>
            {/* Подставляем данные в интерфейс */}
            {busy ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Добавить сделку'}
          {/* Завершаем кнопку */}</button>
          {/* Подставляем данные в интерфейс */}
          {editing && (
            // Выводим кнопку
            <button type="button" disabled={busy} onClick={onCancel}>Отменить редактирование</button>
          // Завершаем вызов или выражение
          )}
        {/* Завершаем блок */}</div>
      {/* Завершаем форму */}</form>
      {/* Подставляем данные в интерфейс */}
      {!editing && (
        // Выводим раскрываемый блок
        <details className={styles.clientDetails}>
          {/* Выводим кнопку раскрытия */}
          <summary>Добавить нового клиента</summary>
          {/* Выводим блок */}
          <div className={styles.inline}>
            {/* Выводим подпись поля */}
            <label>Псевдоним клиента<input maxLength={120} value={newClient} onChange={(e) => setNewClient(e.target.value)} />
            {/* Завершаем подпись поля */}</label>
            {/* Выводим кнопку */}
            <button type="button" disabled={busy || !newClient.trim()} onClick={() => void addClient()}>Создать клиента</button>
          {/* Завершаем блок */}</div>
        {/* Завершаем раскрываемый блок */}</details>
      // Завершаем вызов или выражение
      )}
      {/* Подставляем данные в интерфейс */}
      {error && (
        // Выводим пояснение
        <p role="alert" className="error">
          {/* Подставляем данные в интерфейс */}
          {error}
        {/* Завершаем пояснение */}</p>
      // Завершаем вызов или выражение
      )}
      {/* Подставляем данные в интерфейс */}
      {success && (
        // Выводим пояснение
        <p role="status" className="success">
          {/* Подставляем данные в интерфейс */}
          {success}
        {/* Завершаем пояснение */}</p>
      // Завершаем вызов или выражение
      )}
    {/* Завершаем раздел */}</section>
  ); // Завершаем вызов или выражение
} // Завершаем текущий блок
