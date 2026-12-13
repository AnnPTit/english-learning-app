"use client";

import { useState } from "react";
import {
  CHART_AXIS_TEXT as AXIS_TEXT,
  CHART_BRAND as BRAND,
  CHART_GRID as GRID,
  CHART_SURFACE as SURFACE,
  ChartTooltip as Tooltip,
  ColumnChart,
  useWidth,
} from "@/components/charts";
import { formatDateShortVi, formatDateVi } from "@/lib/date";
import { describeDay, type DayStat, type PartStat, type TrendPoint } from "@/lib/vocab-stats";

/**
 * Biểu đồ của trang thống kê học từ vựng. Phần dùng chung (đo bề ngang, hộp số
 * liệu, biểu đồ cột) nằm trong `src/components/charts.tsx`.
 *
 * Chạm hoặc rê chuột lên biểu đồ để xem số liệu từng điểm, và mọi số liệu đều
 * có trong bảng ở cuối trang cho ai không xem được biểu đồ.
 */

const TREND_HEIGHT = 180;
const TREND_PAD = { top: 16, right: 34, bottom: 24, left: 30 };

export function ScoreTrendChart({ points }: { points: TrendPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const plotW = Math.max(0, width - TREND_PAD.left - TREND_PAD.right);
  const plotH = TREND_HEIGHT - TREND_PAD.top - TREND_PAD.bottom;
  const x = (index: number) =>
    TREND_PAD.left + (points.length === 1 ? plotW / 2 : (index * plotW) / (points.length - 1));
  const y = (score: number) => TREND_PAD.top + (1 - score / 100) * plotH;

  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index)},${y(point.score)}`).join("");
  const area =
    points.length > 1
      ? `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`
      : "";

  function pick(clientX: number, target: SVGSVGElement) {
    if (points.length === 0) return;
    const offset = clientX - target.getBoundingClientRect().left;
    const step = points.length === 1 ? 1 : plotW / (points.length - 1);
    const index = Math.round((offset - TREND_PAD.left) / step);
    setActive(Math.min(points.length - 1, Math.max(0, index)));
  }

  const last = points.length - 1;
  const current = active === null ? null : points[active];

  return (
    <div ref={ref} className="relative" style={{ height: TREND_HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={TREND_HEIGHT}
          role="img"
          aria-label={`Điểm của ${points.length} bài gần nhất, bài mới nhất được ${points[last]?.score ?? 0} điểm`}
          className="touch-pan-y select-none"
          onPointerMove={(event) => pick(event.clientX, event.currentTarget)}
          onPointerDown={(event) => pick(event.clientX, event.currentTarget)}
          onPointerLeave={() => setActive(null)}
        >
          {[0, 50, 100].map((tick) => (
            <g key={tick}>
              <line x1={TREND_PAD.left} x2={width - TREND_PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} />
              <text x={TREND_PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                {tick}
              </text>
            </g>
          ))}

          {points.length > 0 && (
            <>
              <text x={x(0)} y={TREND_HEIGHT - 6} textAnchor={points.length === 1 ? "middle" : "start"} fontSize={11} fill={AXIS_TEXT}>
                {formatDateShortVi(points[0].date)}
              </text>
              {points.length > 1 && (
                <text x={x(last)} y={TREND_HEIGHT - 6} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                  {formatDateShortVi(points[last].date)}
                </text>
              )}
            </>
          )}

          {area && <path d={area} fill={BRAND} fillOpacity={0.1} />}
          {points.length > 1 && (
            <path d={line} fill="none" stroke={BRAND} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}

          {current && active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={TREND_PAD.top}
              y2={y(0)}
              stroke="rgb(30 27 75 / 0.25)"
            />
          )}

          {points.length > 0 && (
            <>
              <circle cx={x(last)} cy={y(points[last].score)} r={4} fill={BRAND} stroke={SURFACE} strokeWidth={2} />
              <text
                x={x(last) + 8}
                y={y(points[last].score)}
                dy="0.32em"
                fontSize={12}
                fontWeight={600}
                fill="currentColor"
              >
                {points[last].score}
              </text>
            </>
          )}

          {current && active !== null && active !== last && (
            <circle cx={x(active)} cy={y(current.score)} r={4} fill={BRAND} stroke={SURFACE} strokeWidth={2} />
          )}
        </svg>
      )}

      {current && active !== null && (
        <Tooltip x={x(active)} y={y(current.score)} width={width}>
          <p className="font-semibold tabular-nums">{current.score}/100</p>
          <p className="truncate text-white/75">{current.title}</p>
          <p className="text-white/60">{formatDateShortVi(current.date)}</p>
        </Tooltip>
      )}
    </div>
  );
}

export function PartBars({ parts }: { parts: PartStat[] }) {
  return (
    <ul className="space-y-3">
      {parts.map((part) => (
        <li key={part.key} className="space-y-1">
          <div className="flex items-baseline justify-between text-sm">
            <span>{part.label}</span>
            <span className="text-xs text-foreground/55">
              trung bình {part.average.toLocaleString("vi-VN")}/{part.max} điểm
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 flex-1 overflow-hidden rounded-r bg-indigo-950/5">
              <div
                className="h-full rounded-r"
                style={{ width: `${part.percent}%`, background: BRAND }}
                role="img"
                aria-label={`${part.label}: ${part.percent}%`}
              />
            </div>
            <span className="w-10 text-right text-sm font-semibold tabular-nums">{part.percent}%</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DailyTimeChart({ days, today }: { days: DayStat[]; today: string }) {
  return (
    <ColumnChart
      ariaLabel={`Số phút làm bài mỗi ngày trong ${days.length} ngày gần nhất`}
      formatTick={(value) => `${value.toLocaleString("vi-VN")} ph`}
      labels={{
        first: days.length ? formatDateShortVi(days[0].date) : "",
        last: days.at(-1)?.date === today ? "Hôm nay" : formatDateShortVi(days.at(-1)?.date ?? today),
      }}
      items={days.map((day) => ({
        key: day.date,
        value: day.durationSec / 60,
        tooltip: (
          <>
            <p className="font-semibold">{day.date === today ? "Hôm nay" : formatDateVi(day.date)}</p>
            <p className="text-white/75">{describeDay(day)}</p>
          </>
        ),
      }))}
    />
  );
}
