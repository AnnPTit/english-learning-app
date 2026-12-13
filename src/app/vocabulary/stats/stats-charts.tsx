"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatDateShortVi, formatDateVi } from "@/lib/date";
import { describeDay, niceCeil, type DayStat, type PartStat, type TrendPoint } from "@/lib/vocab-stats";

/**
 * Biểu đồ của trang thống kê, vẽ tay bằng SVG thay vì thêm thư viện biểu đồ.
 *
 * Mỗi biểu đồ chỉ có một chuỗi số liệu nên chỉ dùng màu brand, không cần chú
 * thích màu. Biểu đồ đo bề ngang thật của khung rồi vẽ theo đúng số pixel đó,
 * để nét vẽ và chữ trên trục không bị co giãn theo màn hình. Chạm hoặc rê chuột
 * lên biểu đồ để xem số liệu từng điểm, và mọi số liệu đều có trong bảng ở
 * cuối trang cho ai không xem được biểu đồ.
 */

const BRAND = "var(--brand)";
const GRID = "rgb(30 27 75 / 0.08)";
const AXIS_TEXT = "rgb(30 27 75 / 0.5)";
const SURFACE = "#ffffff";

/** Bề ngang thật của khung chứa, đo lại mỗi khi khung đổi kích thước. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

/** Hộp số liệu nổi phía trên điểm đang chọn, không tràn khỏi mép khung. */
function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const half = 80;
  const left = Math.min(Math.max(x, half), Math.max(half, width - half));
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-40 -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-xs text-white shadow-lg"
      style={{ left, top: y - 10 }}
    >
      {children}
    </div>
  );
}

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

const DAILY_HEIGHT = 160;
const DAILY_PAD = { top: 12, right: 8, bottom: 24, left: 40 };

/** Thanh hình chữ nhật mọc từ đáy, chỉ bo 4px ở đầu trên. */
function columnPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

export function DailyTimeChart({ days, today }: { days: DayStat[]; today: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const maxMinutes = niceCeil(Math.max(...days.map((day) => day.durationSec / 60)));
  const plotW = Math.max(0, width - DAILY_PAD.left - DAILY_PAD.right);
  const plotH = DAILY_HEIGHT - DAILY_PAD.top - DAILY_PAD.bottom;
  const slot = days.length ? plotW / days.length : 0;
  const barW = Math.min(24, slot * 0.6);
  const y = (minutes: number) => DAILY_PAD.top + (1 - minutes / maxMinutes) * plotH;

  const current = active === null ? null : days[active];

  return (
    <div ref={ref} className="relative" style={{ height: DAILY_HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={DAILY_HEIGHT}
          role="img"
          aria-label={`Số phút làm bài mỗi ngày trong ${days.length} ngày gần nhất`}
          className="touch-pan-y select-none"
          onPointerLeave={() => setActive(null)}
        >
          {[0, maxMinutes / 2, maxMinutes].map((tick) => (
            <g key={tick}>
              <line x1={DAILY_PAD.left} x2={width - DAILY_PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} />
              <text x={DAILY_PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                {tick.toLocaleString("vi-VN")} ph
              </text>
            </g>
          ))}

          {days.map((day, index) => {
            const minutes = day.durationSec / 60;
            const slotX = DAILY_PAD.left + index * slot;
            const barX = slotX + (slot - barW) / 2;
            const top = y(minutes);
            const height = y(0) - top;
            return (
              <g key={day.date}>
                {height > 0.5 && (
                  <path
                    d={columnPath(barX, top, barW, height)}
                    fill={BRAND}
                    fillOpacity={active === null || active === index ? 1 : 0.45}
                  />
                )}
                {/* Vùng chạm cao hết khung, dễ trúng hơn bản thân cái cột. */}
                <rect
                  x={slotX}
                  y={DAILY_PAD.top}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setActive(index)}
                  onPointerDown={() => setActive(index)}
                />
              </g>
            );
          })}

          {days.length > 0 && (
            <>
              <text x={DAILY_PAD.left + slot / 2} y={DAILY_HEIGHT - 6} textAnchor="start" fontSize={11} fill={AXIS_TEXT}>
                {formatDateShortVi(days[0].date)}
              </text>
              <text x={width - DAILY_PAD.right} y={DAILY_HEIGHT - 6} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
                {days.at(-1)?.date === today ? "Hôm nay" : formatDateShortVi(days.at(-1)?.date ?? today)}
              </text>
            </>
          )}
        </svg>
      )}

      {current && active !== null && (
        <Tooltip
          x={DAILY_PAD.left + active * slot + slot / 2}
          y={y(current.durationSec / 60)}
          width={width}
        >
          <p className="font-semibold">{current.date === today ? "Hôm nay" : formatDateVi(current.date)}</p>
          <p className="text-white/75">{describeDay(current)}</p>
        </Tooltip>
      )}
    </div>
  );
}
