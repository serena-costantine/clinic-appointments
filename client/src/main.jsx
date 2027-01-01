import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { MessageProvider } from './components/Messages.jsx';
import { SessionProvider } from './lib/session.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SessionProvider>
      <MessageProvider>
        <App />
      </MessageProvider>
    </SessionProvider>
  </StrictMode>,
);
