import { createContext, useCallback, useContext, useRef, useState } from 'react';

const MessageContext = createContext(null);
export const useMessage = () => useContext(MessageContext);

// Short messages at the bottom of the screen, such as "Account saved."
export function MessageProvider({ children }) {
  const [message, setMessage] = useState(null);
  const timer = useRef();

  const say = useCallback((text, { bad = false } = {}) => {
    clearTimeout(timer.current);
    setMessage({ text, bad });
    timer.current = setTimeout(() => setMessage(null), bad ? 9000 : 5000);
  }, []);

  return (
    <MessageContext value={say}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {message && (
          <div className={`pointer-events-auto flex max-w-xl items-center gap-4 rounded-lg px-5 py-3 font-medium text-white shadow-lg ${message.bad ? 'bg-danger' : 'bg-ink'}`}>
            <span>{message.text}</span>
            <button type="button" className="text-white/80 hover:text-white" onClick={() => setMessage(null)} aria-label="Close message">✕</button>
          </div>
        )}
      </div>
    </MessageContext>
  );
}
