import type { InputHTMLAttributes, Ref } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
  label?: string
  ref?: Ref<HTMLInputElement>
}

export function SearchInput({ value, onChange, label = 'Cari', className, placeholder = 'Cari…', ref, ...props }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" size={18} aria-hidden />
      <input
        ref={ref}
        type="search"
        className="input pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-subtle hover:bg-slate-100 hover:text-ink"
          aria-label="Hapus pencarian"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
