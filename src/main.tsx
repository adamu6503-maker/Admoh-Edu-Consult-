import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {InspectGuard} from './components/InspectGuard.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <InspectGuard>
    <App />
  </InspectGuard>,
);
