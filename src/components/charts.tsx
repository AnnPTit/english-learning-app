"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { niceCeil } from "@/lib/chart-scale";

/**
 * Phần dùng chung của các biểu đồ vẽ tay bằng SVG.
 *
 * Không dùng thư viện biểu đồ để bundle của PWA nhỏ. Biểu đồ đo bề ngang thật
 * của khung rồi vẽ đúng số pixel đó, để nét vẽ và chữ trên trục không co giãn
 * theo màn hình. Mỗi biểu đồ chỉ có một chuỗi số liệu nên chỉ dùng màu brand.
 */

export const CHART_BRAND = "var(--brand)";
export const CHART_GRID = "rgb(30 27 75 / 0.08)";
export const CHART_AXIS_TEXT = "rgb(30 27 75 / 0.5)";
export const CHART_SURFACE = "#ffffff";

/** Bề ngang thật của khung chứa, đo lại mỗi khi khung đổi kích thước. */
export function useWidth<T extends HTMLElement>() {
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
export function ChartTooltip({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: ReactNode;
}) {
  const half = 80;
  const left = Math.min(Math.max(x, half), Math.max(half, width - half));
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-44 -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-xs text-white shadow-lg"
      style={{ left, top: y - 10 }}
    >
      {children}
    </div>
  );
}

/** Thanh hình chữ nhật mọc từ đáy, chỉ bo 4px ở đầu trên. */
export function columnPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

export type ColumnItem = {
  key: string;
  /** Rỗng nghĩa là không có số liệu: không vẽ cột, khác với một cột bằng 0. */
  value: number | null;
  /** Cột nhạt hơn, ví dụ số liệu ước tính hoặc kỳ chưa kết thúc. */
  muted?: boolean;
  tooltip: ReactNode;
};

type ColumnChartProps = {
  items: ColumnItem[];
  ariaLabel: string;
  formatTick: (value: number) => string;
  /** Nhãn dưới trục hoành. Mặc định chỉ ghi cột đầu và cột cuối. */
  labels: { first: string; last: string } | string[];
  height?: number;
};

const PAD = { top: 12, right: 8, bottom: 24, left: 44 };

/**
 * Biểu đồ cột một chuỗi số liệu, chạm hoặc rê chuột để xem từng cột.
 *
 * Vùng chạm của mỗi cột cao hết khung, dễ trúng hơn bản thân cái cột trên
 * điện thoại.
 */
export function ColumnChart({ items, ariaLabel, formatTick, labels, height = 160 }: ColumnChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const maxValue = niceCeil(Math.max(0, ...items.map((item) => item.value ?? 0)));
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const slot = items.length ? plotW / items.length : 0;
  const barW = Math.min(24, Math.max(2, slot - 2), slot * 0.7);
  const y = (value: number) => PAD.top + (1 - value / maxValue) * plotH;

  const current = active === null ? null : items[active];

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          className="touch-pan-y select-none"
          onPointerLeave={() => setActive(null)}
        >
          {[0, maxValue / 2, maxValue].map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={CHART_GRID} />
              <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill={CHART_AXIS_TEXT}>
                {formatTick(tick)}
              </text>
            </g>
          ))}

          {items.map((item, index) => {
            const slotX = PAD.left + index * slot;
            const barX = slotX + (slot - barW) / 2;
            const top = y(item.value ?? 0);
            const barH = y(0) - top;
            const dimmed = active !== null && active !== index;
            return (
              <g key={item.key}>
                {item.value !== null && barH > 0.5 && (
                  <path
                    d={columnPath(barX, top, barW, barH)}
                    fill={CHART_BRAND}
                    fillOpacity={(item.muted ? 0.45 : 1) * (dimmed ? 0.5 : 1)}
                  />
                )}
                <rect
                  x={slotX}
                  y={PAD.top}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setActive(index)}
                  onPointerDown={() => setActive(index)}
                />
              </g>
            );
          })}

          {Array.isArray(labels) ? (
            labels.map((label, index) => (
              <text
                key={`${label}-${index}`}
                x={PAD.left + index * slot + slot / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize={11}
                fill={CHART_AXIS_TEXT}
              >
                {label}
              </text>
            ))
          ) : (
            items.length > 0 && (
              <>
                <text x={PAD.left + slot / 2} y={height - 6} textAnchor="start" fontSize={11} fill={CHART_AXIS_TEXT}>
                  {labels.first}
                </text>
                <text x={width - PAD.right} y={height - 6} textAnchor="end" fontSize={11} fill={CHART_AXIS_TEXT}>
                  {labels.last}
                </text>
              </>
            )
          )}
        </svg>
      )}

      {current && active !== null && (
        <ChartTooltip x={PAD.left + active * slot + slot / 2} y={y(current.value ?? 0)} width={width}>
          {current.tooltip}
        </ChartTooltip>
      )}
    </div>
  );
}
