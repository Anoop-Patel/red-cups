import { useMemo, useState } from 'react';
import { formatCompactCurrency } from '@/utils/format';

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  /** Full tooltip text */
  detail: string;
}

interface BarChartProps {
  data: BarDatum[];
  height?: number;
  ariaLabel: string;
  formatAxis?: (n: number) => string;
}

const niceMax = (max: number): number => {
  if (max <= 0) return 1000;
  const mag = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= max / 1) ?? 10;
  return step * mag;
};

/** Single-series column chart: one brand colour, recessive grid, per-bar tooltip. */
export function BarChart({ data, height = 200, ariaLabel, formatAxis = formatCompactCurrency }: BarChartProps) {
  const [active, setActive] = useState<string | null>(null);
  const max = useMemo(() => niceMax(Math.max(0, ...data.map((d) => d.value))), [data]);
  const ticks = [max, max / 2, 0];
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  const activeDatum = data.find((d) => d.key === active);

  return (
    <div className="rc-bars" role="img" aria-label={ariaLabel}>
      <div className="rc-bars__axis" style={{ height }}>
        {ticks.map((t) => (
          <span key={t}>{formatAxis(t)}</span>
        ))}
      </div>
      <div className="rc-bars__plot" style={{ height }}>
        {ticks.map((t) => (
          <div key={t} className="rc-bars__grid" style={{ bottom: `${(t / max) * 100}%` }} />
        ))}
        <div className="rc-bars__cols">
          {data.map((d, i) => (
            <button
              type="button"
              key={d.key}
              className={`rc-bars__col ${active === d.key ? 'is-active' : ''}`}
              onMouseEnter={() => setActive(d.key)}
              onMouseLeave={() => setActive(null)}
              onClick={() => setActive((a) => (a === d.key ? null : d.key))}
              onFocus={() => setActive(d.key)}
              onBlur={() => setActive(null)}
              aria-label={d.detail}
            >
              <span className="rc-bars__bar" style={{ height: `${d.value > 0 ? Math.max(2, (d.value / max) * 100) : 0}%` }} />
              <span className={`rc-bars__x ${i % labelEvery === 0 ? '' : 'is-hidden'}`}>{d.label}</span>
            </button>
          ))}
        </div>
        {activeDatum && (
          <div
            className="rc-bars__tip"
            style={{ left: `${((data.indexOf(activeDatum) + 0.5) / data.length) * 100}%` }}
            role="tooltip"
          >
            {activeDatum.detail}
          </div>
        )}
      </div>
    </div>
  );
}
