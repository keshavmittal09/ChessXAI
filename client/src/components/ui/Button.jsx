const VARIANTS = {
  primary: 'bg-accent text-black hover:bg-accent-strong',
  ghost: 'bg-surface-2 text-white hover:bg-line',
  danger: 'bg-danger/90 text-white hover:bg-danger',
  outline: 'border border-line text-white hover:bg-surface-2',
};
const SIZES = { sm: 'px-2.5 py-1 text-sm', md: 'px-4 py-2', lg: 'px-5 py-3 text-lg' };

export default function Button({ variant = 'primary', size = 'md', className = '', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    />
  );
}
