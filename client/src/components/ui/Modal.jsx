import { useEffect } from 'react';
import { sounds } from '@/lib/sounds';

export default function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    if (open) sounds.open();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04100fcc] p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className="w-full max-w-md border border-accent/30 bg-[#0d2427f2] p-6 shadow-[0_20px_80px_#000a]"
        style={{ animation: 'gate-in .35s both' }}
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h2 className="realm-title mb-4 text-3xl">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
