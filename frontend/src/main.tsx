import {createRoot} from 'react-dom/client';
import {HashRouter} from 'react-router-dom';
import {PricingProvider} from './app/Provider';
import App from './app/App';
import './styles/global.css';
createRoot(document.getElementById('root')!).render(<HashRouter><PricingProvider><App/></PricingProvider></HashRouter>);
