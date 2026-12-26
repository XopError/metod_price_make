// Подключаем состояние формы и общие параметры анализа.
import { useState, type FormEvent } from 'react';
import { usePricing } from '../app/Provider';

export function ScopeForm() {
  // Храним введённые значения отдельно от уже применённых параметров.
  const { scope, setScope, data, refresh } = usePricing();
  const [product, setProduct] = useState(scope.productKey);
  const [term, setTerm] = useState(String(scope.termMonths));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  // Проверяем срок и порядок дат; при ошибке оставляем прежнюю выборку.
  function apply(e: FormEvent) {
    e.preventDefault();
    if (
      !Number.isInteger(Number(term)) ||
      Number(term) < 1 ||
      Number(term) > 120 ||
      (from && to && from > to)
    ) {
      setError('Проверьте срок и границы периода');
      return;
    }
    setError('');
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
      {/* Поля меняют только форму; кнопка «Показать» применяет значения к анализу. */}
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
      {/* Сообщаем об ошибке, не закрывая форму и остальные страницы. */}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
