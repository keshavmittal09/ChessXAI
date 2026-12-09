const VARIANTS = {
  primary: 'bg-gradient-to-r from-[#9ad3b9] to-[#e0f4df] text-ink font-bold border-transparent shadow-[0_8px_30px_#8ef2c322] hover:shadow-[0_8px_40px_#8ef2c366]',
  ghost: 'bg-[#102c2bd9] text-text border-sage/60 hover:bg-accent hover:text-ink',
  danger: 'bg-[#4a1f1c]/80 text-[#ffd8cf] border-danger/50 hover:bg-danger hover:text-ink',
  outline: 'bg-transparent text-text border-accent/50 hover:bg-accent hover:text-ink',
};
const SIZES = { sm: 'px-2.5 py-1.5 text-[11px]', md: 'px-4 py-2.5 text-xs', lg: 'px-6 py-4 text-sm' };

export default function Button({ variant = 'primary', size = 'md', className = '', ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 border uppercase tracking-[0.12em] backdrop-blur-sm transition-[background,color,box-shadow] duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    />
  );
}
