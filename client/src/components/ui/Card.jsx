export default function Card({ title, action, children, className = '' }) {
  return (
    <section className={`realm-panel border-l-accent/50 p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-display text-xl tracking-tight">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
