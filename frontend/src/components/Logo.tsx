/** Logo CloudDB: đám mây ôm lấy khối trụ database. */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M8.5 23a6 6 0 0 1-.7-11.96A8.6 8.6 0 0 1 24.3 12.4 5.4 5.4 0 0 1 24 23"
          className={inverted ? 'stroke-accent' : 'stroke-primary'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <g className={inverted ? 'stroke-white' : 'stroke-sidebar'} strokeWidth="2">
          <ellipse cx="16" cy="17" rx="4.6" ry="1.9" />
          <path d="M11.4 17v8c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9v-8M11.4 21c0 1.05 2.06 1.9 4.6 1.9s4.6-.85 4.6-1.9" />
        </g>
      </svg>
      <span
        className={`text-xl font-bold tracking-tight ${inverted ? 'text-white' : 'text-sidebar'}`}
      >
        Cloud<span className={inverted ? 'text-accent' : 'text-primary'}>DB</span>
      </span>
    </span>
  )
}
