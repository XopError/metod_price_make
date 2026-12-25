// Подключаем вывод React в HTML
import { createRoot } from 'react-dom/client';
// Подключаем навигацию между страницами
import { HashRouter } from 'react-router-dom';
// Подключаем связь React с Redux
import { Provider } from 'react-redux';
// Подключаем store
import { store } from './store';
// Подключаем доступ к общим данным приложения
import { PricingProvider } from './app/Provider';
// Подключаем навигацию и страницы приложения
import App from './app/App';
// Подключаем стили этого компонента
import './styles/global.css';
// Запускаем React в корневом HTML-элементе
createRoot(document.getElementById('root')!).render(
  // Выводим доступ к Redux
  <Provider store={store}>
    {/* Выводим навигацию по адресам */}
    <HashRouter>
      {/* Выводим загрузку общих данных */}
      <PricingProvider>
        {/* Выводим навигацию и страницы приложения */}
        <App />
      {/* Завершаем загрузку общих данных */}
      </PricingProvider>
    {/* Завершаем навигацию по адресам */}
    </HashRouter>
  {/* Завершаем доступ к Redux */}
  </Provider>,
// Завершаем вызов или выражение
);
