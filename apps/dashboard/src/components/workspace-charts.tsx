'use client';

import { useState } from 'react';

export function Sparkline({
  values,
  color,
  id,
}: {
  values: number[];
  color: string;
  id: string;
}) {
  const safeValues = values.length >= 2 ? values : [0, values[0] ?? 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = Math.max(1, max - min);
  const width = 112;
  const height = 44;
  const padY = 6;

  const points = safeValues.map((value, index) => {
    const x = (index / (safeValues.length - 1)) * width;
    const y = height - padY - ((value - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="ub-sparkline"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutBreakdown({
  slices,
  centerLabel,
}: {
  slices: DonutSlice[];
  centerLabel: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = slices.reduce((sum, item) => sum + item.value, 0);
  const size = 188;
  const stroke = 28;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = slices
    .filter(item => item.value > 0)
    .map((item, idx) => {
      const ratio = total > 0 ? item.value / total : 0;
      const length = ratio * circumference;
      const offset = -cumulative * circumference;
      cumulative += ratio;
      return { ...item, idx, length, offset, pct: Math.round(ratio * 100) };
    });

  const activeSlice = hovered !== null ? segments.find(s => s.idx === hovered) : undefined;

  return (
    <div className="ub-donut-wrap">
      <div className="ub-donut-stage">
        <svg viewBox={`0 0 ${size} ${size}`} className="ub-donut-svg" role="img" aria-label={centerLabel}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EEF3FA"
            strokeWidth={stroke}
          />
          {segments.map(seg => (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hovered === seg.idx ? stroke + 4 : stroke}
              strokeDasharray={`${Math.max(0, seg.length - 1.5)} ${circumference}`}
              strokeDashoffset={seg.offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="ub-donut-segment"
              onMouseEnter={() => setHovered(seg.idx)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </svg>
        <div className="ub-donut-center">
          <strong className="tabular-nums">
            {activeSlice ? activeSlice.value : total}
          </strong>
          <span>{activeSlice ? `${activeSlice.label} (${activeSlice.pct}%)` : centerLabel}</span>
        </div>
      </div>

      <ul className="ub-donut-legend">
        {slices.map((slice, index) => (
          <li
            key={slice.label}
            className={hovered === index ? 'is-active' : ''}
            onMouseEnter={() => slice.value > 0 && setHovered(index)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="ub-legend-dot" style={{ backgroundColor: slice.color }} />
            <span className="ub-legend-label">{slice.label}</span>
            <strong className="tabular-nums">{slice.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface TimelinePoint {
  label: string;
  projects: number;
  targets: number;
  events: number;
}

export function ActivityLineChart({
  points,
}: {
  points: TimelinePoint[];
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const data = points.length >= 2 ? points : [
    { label: 'Start', projects: 0, targets: 0, events: 0 },
    { label: 'Today', projects: points[0]?.projects ?? 0, targets: points[0]?.targets ?? 0, events: points[0]?.events ?? 0 },
  ];

  const width = 620;
  const height = 228;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const rawMax = Math.max(
    4,
    ...data.flatMap(d => [d.projects, d.targets, d.events]),
  );
  const maxVal = Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(ratio => Math.round(maxVal * ratio));

  const xPos = (index: number) =>
    padLeft + (index / Math.max(1, data.length - 1)) * innerW;
  const yPos = (value: number) =>
    padTop + innerH - (value / Math.max(1, maxVal)) * innerH;

  function buildPath(selector: (pt: TimelinePoint) => number) {
    return data
      .map((pt, i) => {
        const x = xPos(i);
        const y = yPos(selector(pt));
        if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
        const prevX = xPos(i - 1);
        const prevY = yPos(selector(data[i - 1]));
        const cx = ((prevX + x) / 2).toFixed(1);
        return `C ${cx} ${prevY.toFixed(1)}, ${cx} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }

  const series = [
    { key: 'events' as const, label: 'Audit events', color: '#2560BD' },
    { key: 'targets' as const, label: 'Targets', color: '#10B981' },
    { key: 'projects' as const, label: 'Projects', color: '#0EA5E9' },
  ];

  const activePoint = activeIndex !== null ? data[activeIndex] : null;

  return (
    <div className="ub-linechart-wrap">
      <div className="ub-linechart-legend">
        {series.map(item => (
          <span key={item.key} className="ub-series-item">
            <i style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
        {activePoint && (
          <span className="ub-linechart-readout tabular-nums">
            {activePoint.label}: {activePoint.events} events · {activePoint.targets} targets · {activePoint.projects} projects
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="ub-linechart-svg"
        role="img"
        aria-label="Workspace activity timeline chart"
        onMouseLeave={() => setActiveIndex(null)}
      >
        {yTicks.map(tick => {
          const y = yPos(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#EDF2F9"
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                fill="#8A9AB2"
                fontSize="11"
                fontWeight="600"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {series.map(item => (
          <path
            key={item.key}
            d={buildPath(pt => pt[item.key])}
            fill="none"
            stroke={item.color}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ))}

        {activeIndex !== null && (
          <line
            x1={xPos(activeIndex)}
            y1={padTop}
            x2={xPos(activeIndex)}
            y2={padTop + innerH}
            stroke="#CBD8EC"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {data.map((pt, index) => {
          const x = xPos(index);
          const showLabel =
            data.length <= 8 ||
            index === 0 ||
            index === data.length - 1 ||
            index % Math.ceil(data.length / 6) === 0;
          return (
            <g key={`${pt.label}-${index}`}>
              {showLabel && (
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#8A9AB2"
                  fontSize="11"
                  fontWeight="600"
                >
                  {pt.label}
                </text>
              )}
              {activeIndex === index &&
                series.map(item => (
                  <circle
                    key={item.key}
                    cx={x}
                    cy={yPos(pt[item.key])}
                    r="4"
                    fill="#FFFFFF"
                    stroke={item.color}
                    strokeWidth="2.2"
                  />
                ))}
              <rect
                x={x - innerW / Math.max(2, data.length * 2)}
                y={padTop}
                width={innerW / Math.max(1, data.length)}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setActiveIndex(index)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
