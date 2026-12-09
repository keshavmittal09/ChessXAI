import { useEffect, useRef, useState } from 'react';
import { MessageSquareOff, Send } from 'lucide-react';
import { useSettings } from '@/store/settings';

export default function Chat({ messages, onSend, disabled, meId }) {
  const [text, setText] = useState('');
  const [muted, setMuted] = useState(false);
  const { chatEnabled, toggle } = useSettings();
  const endRef = useRef(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  const visible = muted ? messages.filter((m) => m.userId === meId) : messages;

  return (
    <section className="flex min-h-0 flex-col rounded-lg bg-surface" aria-label="Game chat">
      <header className="flex items-center justify-between border-b border-line/60 px-3 py-2 text-sm">
        <span className="font-semibold">Chat</span>
        <div className="flex gap-2 text-xs text-muted">
          {chatEnabled && (
            <button onClick={() => setMuted((m) => !m)} className="hover:text-white">
              {muted ? 'Unmute opponent' : 'Mute opponent'}
            </button>
          )}
          <button onClick={() => toggle('chatEnabled')} className="hover:text-white">
            {chatEnabled ? 'Disable chat' : 'Enable chat'}
          </button>
        </div>
      </header>
      {chatEnabled ? (
        <>
          <div className="h-40 space-y-1 overflow-y-auto px-3 py-2 text-sm lg:h-48" aria-live="polite">
            {visible.length === 0 && <p className="text-muted">Say hi. Be nice.</p>}
            {visible.map((m, i) => (
              <p key={i} className="break-words">
                <span className={`font-semibold ${m.userId === meId ? 'text-accent' : 'text-white'}`}>{m.username}:</span>{' '}
                <span className="text-[#d8d4cc]">{m.text}</span>
              </p>
            ))}
            <div ref={endRef} />
          </div>
          <form
            className="flex gap-2 border-t border-line/60 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              onSend(text);
              setText('');
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              disabled={disabled}
              placeholder={disabled ? 'Only players can chat' : 'Message…'}
              aria-label="Chat message"
              className="min-w-0 flex-1 rounded-md bg-surface-2 px-3 py-1.5 text-sm outline-none placeholder:text-muted"
            />
            <button type="submit" disabled={disabled || !text.trim()} className="rounded-md bg-accent px-3 text-black disabled:opacity-40" aria-label="Send">
              <Send size={16} />
            </button>
          </form>
        </>
      ) : (
        <p className="flex items-center gap-2 p-3 text-sm text-muted">
          <MessageSquareOff size={16} /> Chat is disabled
        </p>
      )}
    </section>
  );
}
