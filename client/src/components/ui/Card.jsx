export default function Card({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-lg border border-line/60 bg-surface p-4 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
