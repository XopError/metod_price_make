import {createRoot} from 'react-dom/client';
import {HashRouter} from 'react-router-dom';
import {PricingProvider} from './Provider';
import App from './App';
import './styles.css';
createRoot(document.getElementById('root')!).render(<HashRouter><PricingProvider><App/></PricingProvider></HashRouter>);
