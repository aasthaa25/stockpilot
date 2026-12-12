import { useId } from 'react';
import { Search } from 'lucide-react';

const base =
  'block w-full rounded-lg border bg-white text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:ring-2 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500';
const tone = (error) =>
  error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20';

export function Field({ label, error, hint, required, children, htmlFor, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export function Input({ label, error, hint, required, className = '', prefix, ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">{prefix}</span>}
        <input id={id} aria-invalid={Boolean(error)} className={`${base} ${tone(error)} h-10 ${prefix ? 'pl-7' : 'px-3'} pr-3`} {...props} />
      </div>
    </Field>
  );
}

export function Textarea({ label, error, hint, required, className = '', ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <textarea id={id} rows={3} aria-invalid={Boolean(error)} className={`${base} ${tone(error)} px-3 py-2`} {...props} />
    </Field>
  );
}

export function Select({ label, error, hint, required, className = '', children, ...props }) {
  const id = useId();
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={id} className={className}>
      <select id={id} aria-invalid={Boolean(error)} className={`${base} ${tone(error)} h-10 px-3 pr-8`} {...props}>
        {children}
      </select>
    </Field>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${base} ${tone()} h-10 pr-3 pl-9`}
      />
    </div>
  );
}

/** Compact select for filter bars (no label/error chrome). */
export function FilterSelect({ value, onChange, children, label, className = '' }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={`${base.replace('block w-full', 'block')} ${tone()} h-10 min-w-40 px-3 pr-8 ${className}`}
    >
      {children}
    </select>
  );
}
