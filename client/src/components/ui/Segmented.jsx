export default function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-md bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded px-3 py-1.5 text-sm font-medium ${value === o.value ? 'bg-accent text-black' : 'text-muted hover:text-white'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
