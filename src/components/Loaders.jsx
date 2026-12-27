// Loading drawings: a candle flame for candles, a layer-by-layer print for 3D.
export function FlameLoader({ className = 'h-14 w-14' }) {
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden="true">
      <g className="origin-[24px_30px] animate-flicker">
        <path d="M24 4c6 9 9 14 9 19a9 9 0 0 1-18 0c0-5 3-10 9-19z" fill="#F4A340" />
        <path d="M24 15c3 4 4 7 4 10a4 4 0 0 1-8 0c0-3 1-6 4-10z" fill="#FFE3A3" />
      </g>
      <path d="M24 32v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="13" y="37" width="22" height="20" rx="3" fill="currentColor" opacity=".85" />
    </svg>
  )
}

export function PrintLoader({ className = 'h-14 w-14' }) {
  const layers = [[10, 28], [11, 26], [14, 20], [16, 16], [15, 18], [17, 14]]
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden="true">
      {layers.map(([x, w], i) => (
        <rect key={i} x={x} y={49 - i * 5} width={w} height="4" rx="2" fill="currentColor"
          className="print-layer" style={{ animationDelay: `${i * 0.16}s` }} />
      ))}
      <path d="M3 56h42" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <g className="print-head">
        <path d="M18 2h12v7l-6 6-6-6z" fill="#FF7A45" />
      </g>
    </svg>
  )
}
