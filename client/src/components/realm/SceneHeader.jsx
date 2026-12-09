/** Scene title block from the design: caption · kicker · serif title. */
export default function SceneHeader({ caption, kicker, title, children, className = '' }) {
  return (
    <header className={`mb-5 ${className}`}>
      {caption && <p className="realm-caption mb-3">{caption}</p>}
      {kicker && <small className="text-[11px] tracking-[0.3em] text-muted uppercase">{kicker}</small>}
      <h1 className="realm-title mt-2 text-[clamp(34px,5vw,64px)]">{title}</h1>
      {children}
    </header>
  );
}
