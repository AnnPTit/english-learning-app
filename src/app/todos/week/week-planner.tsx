"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckSquare, Copy, LoaderCircle, Plus, Square, Trash2 } from "lucide-react";
import { formatDateShortVi } from "@/lib/date";
import {
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  formatTimeRange,
  isStartReminder,
  weekDates,
  type ActivityInput,
  type DaySummary,
  type TimetableActivity,
} from "@/lib/timetable";
import { deleteTodo, toggleTodo } from "../actions";
import { addActivity, copyLastWeek, editActivity } from "./actions";

/**
 * Thời khoá biểu một tuần, xếp dọc từ thứ Hai đến Chủ nhật cho vừa màn điện thoại.
 *
 * Mỗi hoạt động là một Todo, nên tick xong hay xoá ở đây cũng là tick, xoá trong
 * Việc cần làm. Thêm hoạt động có thể chọn nhiều ngày một lúc, ví dụ luyện nói
 * vào thứ Tư, thứ Năm và thứ Sáu.
 */

const CARD = "rounded-2xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5";
const INPUT =
  "w-full min-w-0 rounded-xl border border-indigo-950/15 bg-white px-3 py-2 text-foreground outline-none focus:border-brand";
const LABEL = "mb-1 block text-xs font-medium text-foreground/55";

type Props = {
  weekStart: string;
  today: string;
  activities: TimetableActivity[];
  summary: DaySummary[];
  otherCounts: Record<string, number>;
  previousCount: number;
};

/** Đang mở form nào: thêm mới (kèm các ngày chọn sẵn) hoặc sửa một hoạt động. */
type Editor = { mode: "add"; dates: string[] } | { mode: "edit"; id: string } | null;

export function WeekPlanner({ weekStart, today, activities, summary, otherCounts, previousCount }: Props) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const dates = weekDates(weekStart);
  const defaultDay = dates.includes(today) ? today : dates[0];

  function run(task: () => Promise<{ ok: true; message?: string } | { ok: false; error: string } | void>) {
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await task();
        if (result && !result.ok) {
          setError(result.error);
          return;
        }
        if (result?.message) setNotice(result.message);
        router.refresh();
      } catch {
        setError("Không lưu được, hãy thử lại.");
      }
    });
  }

  function openAdd(date?: string) {
    setNotice("");
    setError("");
    setEditor({ mode: "add", dates: [date ?? defaultDay] });
    if (date) {
      // Form thêm nằm trên cùng, cuộn lên để người dùng thấy ngay.
      requestAnimationFrame(() =>
        document.getElementById("activity-form")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  }

  const empty = activities.length === 0;

  return (
    <div className="space-y-4">
      {editor?.mode === "add" ? (
        <ActivityForm
          key={editor.dates.join(",")}
          weekStart={weekStart}
          multiple
          initial={{ title: "", dates: editor.dates, startTime: "", endTime: "", note: "", remind: false }}
          pending={pending}
          error={error}
          onCancel={() => {
            setEditor(null);
            setError("");
          }}
          onSubmit={(input) =>
            run(async () => {
              const result = await addActivity(input);
              if (result.ok) setEditor(null);
              return result;
            })
          }
        />
      ) : (
        <button
          type="button"
          onClick={() => openAdd()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-300 transition-colors hover:bg-brand-dark"
        >
          <Plus className="size-4.5" strokeWidth={2.5} />
          Thêm hoạt động
        </button>
      )}

      {error && !editor && <ErrorText text={error} />}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {previousCount > 0 && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => copyLastWeek(weekStart))}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand-dark transition-colors hover:bg-indigo-100 disabled:opacity-60 ${
            empty ? "bg-indigo-50" : "border border-indigo-950/10"
          }`}
        >
          <Copy className="size-4" />
          {empty ? `Chép ${previousCount} hoạt động của tuần trước` : "Chép phần còn thiếu từ tuần trước"}
        </button>
      )}

      {dates.map((date, index) => {
        const items = activities.filter((a) => a.date === date);
        const day = summary[index];
        const isToday = date === today;
        const others = otherCounts[date] ?? 0;
        return (
          <section
            key={date}
            aria-labelledby={`day-${date}`}
            className={`${CARD} ${isToday ? "ring-2 ring-brand/30" : ""}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id={`day-${date}`} className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-foreground">{WEEKDAY_NAMES[index]}</span>
                <span className="text-xs text-foreground/45">{formatDateShortVi(date)}</span>
                {isToday && (
                  <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-dark">
                    Hôm nay
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-1.5">
                {day.total > 0 && (
                  <span className="text-xs text-foreground/45">
                    {day.done}/{day.total}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Thêm hoạt động vào ${WEEKDAY_NAMES[index]}`}
                  onClick={() => openAdd(date)}
                  className="flex size-8 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
                >
                  <Plus className="size-4.5" />
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="mt-1 text-xs text-foreground/40">Chưa có hoạt động.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {items.map((activity) =>
                  editor?.mode === "edit" && editor.id === activity.id ? (
                    <li key={activity.id}>
                      <ActivityForm
                        weekStart={weekStart}
                        initial={{
                          title: activity.title,
                          dates: [activity.date],
                          startTime: activity.startTime ?? "",
                          endTime: activity.endTime ?? "",
                          note: activity.note ?? "",
                          remind: isStartReminder(activity.remindAt, activity.date, activity.startTime),
                        }}
                        pending={pending}
                        error={error}
                        onCancel={() => {
            setEditor(null);
            setError("");
          }}
                        onDelete={() => {
                          if (!window.confirm(`Xoá "${activity.title}" khỏi thời khoá biểu và Việc cần làm?`)) return;
                          run(async () => {
                            await deleteTodo(activity.id);
                            setEditor(null);
                          });
                        }}
                        onSubmit={(input) =>
                          run(async () => {
                            const result = await editActivity(activity.id, input);
                            if (result.ok) setEditor(null);
                            return result;
                          })
                        }
                      />
                    </li>
                  ) : (
                    <ActivityRow
                      key={activity.id}
                      activity={activity}
                      disabled={pending}
                      onToggle={() => run(() => toggleTodo(activity.id))}
                      onEdit={() => {
                        setNotice("");
                        setError("");
                        setEditor({ mode: "edit", id: activity.id });
                      }}
                    />
                  ),
                )}
              </ul>
            )}

            {others > 0 && (
              <Link
                href={`/todos?date=${date}`}
                className="mt-2 inline-block text-xs text-brand-dark underline underline-offset-2"
              >
                Còn {others} việc khác trong ngày
              </Link>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ActivityRow({
  activity,
  disabled,
  onToggle,
  onEdit,
}: {
  activity: TimetableActivity;
  disabled: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const time = formatTimeRange(activity.startTime, activity.endTime);
  const muted = activity.completed || activity.skipped;
  return (
    <li className="flex items-start gap-2 rounded-xl bg-indigo-950/[0.02] px-2 py-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        aria-label={activity.completed ? `Đánh dấu ${activity.title} chưa xong` : `Đánh dấu ${activity.title} đã xong`}
        className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-60 ${
          activity.completed ? "text-brand-dark" : "text-foreground/25 hover:text-brand"
        }`}
      >
        {activity.completed ? <CheckSquare className="size-5" /> : <Square className="size-5" />}
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Sửa ${activity.title}`}
        className="min-w-0 flex-1 rounded-lg text-left"
      >
        {time && (
          <span className={`block text-xs font-medium ${muted ? "text-foreground/35" : "text-brand-dark"}`}>
            {time}
            {activity.remindAt && !activity.completed && (
              <Bell className="ml-1 inline size-3 align-[-1px]" aria-label="Có nhắc qua Telegram" />
            )}
          </span>
        )}
        <span
          className={`block text-sm ${
            activity.completed ? "text-foreground/35 line-through" : activity.skipped ? "text-foreground/40" : "text-foreground"
          }`}
        >
          {activity.title}
        </span>
        {activity.note && <span className="block text-xs text-foreground/50">{activity.note}</span>}
        {activity.skipped && <span className="block text-[11px] text-amber-700">Đã bỏ qua</span>}
      </button>
    </li>
  );
}

function ActivityForm({
  weekStart,
  initial,
  multiple = false,
  pending,
  error,
  onSubmit,
  onCancel,
  onDelete,
}: {
  weekStart: string;
  initial: ActivityInput;
  multiple?: boolean;
  pending: boolean;
  error: string;
  onSubmit: (input: ActivityInput) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [selected, setSelected] = useState<string[]>(initial.dates);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [endTime, setEndTime] = useState(initial.endTime);
  const [note, setNote] = useState(initial.note);
  const [remind, setRemind] = useState(initial.remind);
  const dates = weekDates(weekStart);
  const idPrefix = multiple ? "add" : "edit";

  function toggleDay(date: string) {
    if (!multiple) {
      setSelected([date]);
      return;
    }
    setSelected((current) =>
      current.includes(date) ? current.filter((d) => d !== date) : [...current, date],
    );
  }

  return (
    <form
      id={multiple ? "activity-form" : undefined}
      className={`${CARD} scroll-mt-4 space-y-3 ${multiple ? "" : "border-brand/30"}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ title, dates: selected, startTime, endTime, note, remind: remind && !!startTime });
      }}
    >
      <p className="text-sm font-semibold text-foreground">{multiple ? "Thêm hoạt động" : "Sửa hoạt động"}</p>

      <div>
        <label htmlFor={`${idPrefix}-title`} className={LABEL}>
          Tên hoạt động
        </label>
        <input
          id={`${idPrefix}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={MAX_TITLE_LENGTH}
          placeholder="Ví dụ: Học 5 từ vựng mới"
          required
          autoFocus={multiple}
          className={INPUT}
        />
      </div>

      <fieldset>
        <legend className={LABEL}>{multiple ? "Ngày trong tuần (chọn được nhiều ngày)" : "Ngày"}</legend>
        <div className="grid grid-cols-7 gap-1">
          {dates.map((date, index) => {
            const active = selected.includes(date);
            return (
              <button
                key={date}
                type="button"
                aria-pressed={active}
                aria-label={`${WEEKDAY_NAMES[index]} ${formatDateShortVi(date)}`}
                onClick={() => toggleDay(date)}
                className={`flex flex-col items-center rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  active ? "bg-brand text-white" : "bg-indigo-950/[0.04] text-foreground/60 hover:bg-indigo-50"
                }`}
              >
                {WEEKDAY_SHORT[index]}
                <span className={`text-[10px] font-normal ${active ? "text-white/80" : "text-foreground/40"}`}>
                  {date.slice(8)}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Ô giờ luôn render 16px (rule chống zoom của iOS), nên chia đều hai cột. */}
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-start`} className={LABEL}>
            Bắt đầu
          </label>
          <input
            id={`${idPrefix}-start`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            className={`${INPUT} min-h-[42px]`}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-end`} className={LABEL}>
            Kết thúc
          </label>
          <input
            id={`${idPrefix}-end`}
            type="time"
            value={endTime}
            disabled={!startTime}
            onChange={(event) => setEndTime(event.target.value)}
            className={`${INPUT} min-h-[42px] disabled:bg-indigo-950/5`}
          />
        </div>
      </div>
      <p className="-mt-1.5 text-[11px] text-foreground/45">Giờ không bắt buộc. Hoạt động có giờ được xếp lên trước.</p>

      <div>
        <label htmlFor={`${idPrefix}-note`} className={LABEL}>
          Ghi chú
        </label>
        <input
          id={`${idPrefix}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={MAX_NOTE_LENGTH}
          placeholder="Không bắt buộc"
          className={INPUT}
        />
      </div>

      <label className={`flex items-start gap-2 text-sm ${startTime ? "text-foreground/70" : "text-foreground/35"}`}>
        <input
          type="checkbox"
          checked={remind && !!startTime}
          disabled={!startTime}
          onChange={(event) => setRemind(event.target.checked)}
          className="mt-0.5 size-4 accent-indigo-600"
        />
        <span>Nhắc qua Telegram lúc bắt đầu</span>
      </label>

      {error && <ErrorText text={error} />}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={pending || selected.length === 0}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
        >
          {pending && <LoaderCircle className="size-4 animate-spin" />}
          {multiple && selected.length > 1 ? `Thêm vào ${selected.length} ngày` : multiple ? "Thêm" : "Lưu"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl px-4 py-2.5 text-sm font-medium text-foreground/60 transition-colors hover:bg-indigo-50"
        >
          Huỷ
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            disabled={pending}
            aria-label="Xoá hoạt động"
            className="flex size-10 items-center justify-center rounded-xl text-red-500 transition-colors hover:bg-red-50 disabled:opacity-60"
          >
            <Trash2 className="size-4.5" />
          </button>
        )}
      </div>
    </form>
  );
}

function ErrorText({ text }: { text: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
      {text}
    </p>
  );
}
