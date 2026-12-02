"use client";

import { useEffect, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  CircleOff,
  GripVertical,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import {
  clearTodoReminder,
  deleteTodo,
  reorderTodoItems,
  setTodoReminder,
  setTodoReminderAfter,
  toggleTodo,
  toggleTodoSkipped,
} from "./actions";
import { formatDateTimeVi, formatDateVi, toDateTimeLocalVi } from "@/lib/date";

export type TodoItemData = {
  id: string;
  title: string;
  completed: boolean;
  skipped: boolean;
  date: string;
  sortOrder: number;
  createdAt: string;
  remindAt: string | null;
  remindedAt: string | null;
};

export function TodoList({
  initialItems,
  date,
  reorderable = false,
  showAssignedDate = false,
}: {
  initialItems: TodoItemData[];
  date: string;
  reorderable?: boolean;
  showAssignedDate?: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  const [isPending, startTransition] = useTransition();
  const latestItems = useRef(initialItems);
  const activeDrag = useRef<string | null>(null);

  useEffect(() => {
    latestItems.current = initialItems;
    setItems(initialItems);
  }, [initialItems]);

  function setOrderedItems(next: TodoItemData[]) {
    latestItems.current = next;
    setItems(next);
  }

  function saveOrder(next: TodoItemData[]) {
    setOrderedItems(next);
    setSaveError("");
    startTransition(async () => {
      try {
        await reorderTodoItems(date, next.map((item) => item.id));
      } catch {
        setSaveError("Không lưu được thứ tự. Danh sách đã được làm mới.");
      }
    });
  }

  function moveByKeyboard(itemId: string, delta: number) {
    if (!reorderable) return;
    const current = latestItems.current;
    const from = current.findIndex((item) => item.id === itemId);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= current.length) return;
    const next = [...current];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    saveOrder(next);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>, itemId: string) {
    if (!reorderable || isPending) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    activeDrag.current = itemId;
    setDraggedId(itemId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const movingId = activeDrag.current;
    if (!movingId) return;

    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const row = hit?.closest<HTMLElement>("[data-todo-id]");
    const overId = row?.dataset.todoId;
    if (!row || !overId || overId === movingId) return;

    const current = latestItems.current;
    const from = current.findIndex((item) => item.id === movingId);
    const over = current.findIndex((item) => item.id === overId);
    if (from < 0 || over < 0) return;

    let to = over;
    if (event.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2) to += 1;
    if (from < to) to -= 1;
    if (to === from) return;

    const next = [...current];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrderedItems(next);
  }

  function finishDrag() {
    const movingId = activeDrag.current;
    if (!movingId) return;
    activeDrag.current = null;
    setDraggedId(null);
    saveOrder(latestItems.current);
  }

  return (
    <div className="space-y-2">
      {saveError && <p role="status" className="text-xs text-red-600">{saveError}</p>}
      <ul className="space-y-2" aria-busy={isPending}>
        {items.map((todo, index) => (
          <li
            key={todo.id}
            data-todo-id={todo.id}
            className={`rounded-xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5 transition-opacity ${draggedId === todo.id ? "opacity-50" : ""}`}
          >
            <div className="flex items-center gap-2">
              {reorderable && (
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Đưa ${todo.title} lên trước`}
                    disabled={index === 0 || isPending}
                    onClick={() => moveByKeyboard(todo.id, -1)}
                    className="flex size-6 items-center justify-center rounded text-foreground/30 hover:bg-indigo-50 hover:text-brand-dark disabled:opacity-20"
                  >
                    <ChevronUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Kéo để sắp xếp ${todo.title}`}
                    disabled={isPending}
                    onPointerDown={(event) => handlePointerDown(event, todo.id)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    className="flex size-7 touch-none items-center justify-center rounded text-foreground/35 hover:bg-indigo-50 hover:text-brand-dark disabled:opacity-40"
                  >
                    <GripVertical className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Đưa ${todo.title} xuống sau`}
                    disabled={index === items.length - 1 || isPending}
                    onClick={() => moveByKeyboard(todo.id, 1)}
                    className="flex size-6 items-center justify-center rounded text-foreground/30 hover:bg-indigo-50 hover:text-brand-dark disabled:opacity-20"
                  >
                    <ChevronDown className="size-4" />
                  </button>
                </div>
              )}

              <form action={toggleTodo.bind(null, todo.id)}>
                <button
                  type="submit"
                  aria-label={todo.completed ? "Đánh dấu chưa xong" : "Đánh dấu đã xong"}
                  className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors ${todo.completed ? "text-brand-dark" : "text-foreground/25 hover:text-brand"}`}
                >
                  {todo.completed ? <CheckSquare className="size-5" /> : <Square className="size-5" />}
                </button>
              </form>

              <p className={`min-w-0 flex-1 text-sm ${todo.completed ? "text-foreground/35 line-through" : todo.skipped ? "text-foreground/40" : "text-foreground"}`}>
                {todo.title}
              </p>

              {!todo.completed && (
                <form action={toggleTodoSkipped.bind(null, todo.id)}>
                  <button
                    type="submit"
                    aria-label={todo.skipped ? "Đưa việc trở lại danh sách cần làm" : "Bỏ qua việc này"}
                    title={todo.skipped ? "Đưa lại vào danh sách" : "Bỏ qua"}
                    className="flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/30 transition-colors hover:bg-amber-50 hover:text-amber-600"
                  >
                    {todo.skipped ? <RotateCcw className="size-4" /> : <CircleOff className="size-4" />}
                  </button>
                </form>
              )}

              <form action={deleteTodo.bind(null, todo.id)}>
                <button type="submit" aria-label="Xóa" className="flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/25 transition-colors hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="size-4" />
                </button>
              </form>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 text-[11px] text-foreground/40">
              {showAssignedDate && <span>Ngày dự kiến: {formatDateVi(todo.date)}</span>}
              <span>Ngày tạo: {formatDateTimeVi(todo.createdAt)}</span>
              {todo.remindAt && (
                <span className={todo.remindedAt ? "text-emerald-600" : "text-brand-dark"}>
                  {todo.remindedAt
                    ? `Đã nhắc ${formatDateTimeVi(todo.remindedAt)}`
                    : `Nhắc lúc ${formatDateTimeVi(todo.remindAt)}`}
                </span>
              )}
              {showAssignedDate && (
                <Link href={`/todos?date=${todo.date}`} className="text-brand-dark underline underline-offset-2">
                  Mở ngày này
                </Link>
              )}
            </div>

            {!todo.completed && !todo.skipped && (
              <details className="group mt-2 border-t border-indigo-950/5 pt-2">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-foreground/45 hover:text-brand-dark">
                  <span>{todo.remindAt ? "Đổi hoặc hủy nhắc" : "Hẹn giờ nhắc"}</span>
                  <ChevronDown className="size-3 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-2 space-y-2">
                  <form action={setTodoReminder.bind(null, todo.id)} className="flex items-end gap-2">
                    <label className="min-w-0 flex-1 text-[11px] text-foreground/50">
                      Ngày, giờ nhắc (giờ Việt Nam)
                      <input
                        type="datetime-local"
                        name="remindAt"
                        defaultValue={todo.remindAt ? toDateTimeLocalVi(new Date(todo.remindAt)) : ""}
                        className="mt-1 block w-full rounded-lg border border-indigo-950/10 bg-white px-2 py-1.5 text-xs text-foreground"
                      />
                    </label>
                    <button type="submit" className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-brand-dark hover:bg-indigo-100">
                      Lưu
                    </button>
                  </form>
                  <div className="flex flex-wrap gap-2">
                    <form action={setTodoReminderAfter.bind(null, todo.id, 30)}>
                      <button type="submit" className="rounded-lg border border-indigo-950/10 px-2.5 py-1.5 text-xs text-foreground/60 hover:bg-indigo-50">Sau 30 phút</button>
                    </form>
                    <form action={setTodoReminderAfter.bind(null, todo.id, 60)}>
                      <button type="submit" className="rounded-lg border border-indigo-950/10 px-2.5 py-1.5 text-xs text-foreground/60 hover:bg-indigo-50">Sau 1 giờ</button>
                    </form>
                    {todo.remindAt && (
                      <form action={clearTodoReminder.bind(null, todo.id)}>
                        <button type="submit" className="rounded-lg px-2.5 py-1.5 text-xs text-red-500 hover:bg-red-50">Hủy nhắc</button>
                      </form>
                    )}
                  </div>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
