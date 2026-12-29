interface StoreFilterProps {
  stores: string[]
  value: string
  onChange: (store: string) => void
}

export function StoreFilter({ stores, value, onChange }: StoreFilterProps) {
  return (
    <label className="mt-10 flex items-center gap-3">
      Store
      <select
        className="rounded border border-rule bg-white px-3 py-1.5"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
      >
        <option value="">All stores</option>
        {[...new Set(stores)].toSorted().map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </label>
  )
}
