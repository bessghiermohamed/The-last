import { STAT_META } from '../game/storyData';
import type { StatKey, Stats } from '../game/types';

interface StatRadarChartProps {
  stats: Stats;
}

const STAT_ORDER: StatKey[] = ['str', 'agi', 'vit', 'int', 'per', 'wil'];

export function StatRadarChart({ stats }: StatRadarChartProps) {
  const size = 216;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 70;
  const maxVal = Math.max(24, ...Object.values(stats), 18);

  const getPoint = (index: number, ratio: number) => {
    const angle = (-Math.PI / 2) + (index * Math.PI * 2) / 6;
    return {
      x: cx + Math.cos(angle) * maxRadius * ratio,
      y: cy + Math.sin(angle) * maxRadius * ratio,
    };
  };

  const ringLevels = [0.33, 0.66, 1];

  const dataPolygon = STAT_ORDER.map((key, idx) => {
    const ratio = Math.min(1, Math.max(0.16, stats[key] / maxVal));
    const pt = getPoint(idx, ratio);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[216px] h-auto"
        role="img"
        aria-label="مخطط توازن إحصائيات الصياد"
      >
        {/* Background grid rings */}
        {ringLevels.map((lvl) => {
          const pts = STAT_ORDER.map((_, idx) => {
            const p = getPoint(idx, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill={lvl === 1 ? 'rgba(13, 28, 56, 0.55)' : 'none'}
              stroke="rgba(104, 174, 245, 0.2)"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis lines */}
        {STAT_ORDER.map((key, idx) => {
          const edge = getPoint(idx, 1);
          return (
            <line
              key={key}
              x1={cx}
              y1={cy}
              x2={edge.x}
              y2={edge.y}
              stroke="rgba(104, 174, 245, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {/* Player stats shape */}
        <polygon
          points={dataPolygon}
          fill="rgba(78, 168, 255, 0.22)"
          stroke="#5DB3FF"
          strokeWidth="1.75"
        />

        {/* Vertices and labels */}
        {STAT_ORDER.map((key, idx) => {
          const ratio = Math.min(1, Math.max(0.16, stats[key] / maxVal));
          const vertex = getPoint(idx, ratio);
          const labelPt = getPoint(idx, 1.3);
          return (
            <g key={key}>
              <circle
                cx={vertex.x}
                cy={vertex.y}
                r="3.2"
                fill="#E5B85C"
                stroke="#071022"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y - 3}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#DCE8F8"
                fontSize="11"
                fontWeight="600"
              >
                {STAT_META[key].short}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 11}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#E5B85C"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {stats[key]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
