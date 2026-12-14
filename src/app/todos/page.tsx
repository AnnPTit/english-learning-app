import Link from "next/link";
import { CalendarDays, ChartColumn, ChevronLeft, ChevronRight, ListTodo, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { addDays, isDateString, todayDateString, formatDateVi } from "@/lib/date";
import { listArchivedTodos, listTodosByDate } from "@/lib/todos";
import { createTodo } from "./actions";
import { TodoList, type TodoItemData } from "./todo-list";

export const dynamic = "force-dynamic";

export default async function TodosPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const today = todayDateString();
  const selectedDate = date && isDateString(date) ? date : today;
  const user = await getCurrentUser();
  const [todos, archivedTodos] = await Promise.all([
    listTodosByDate(user.id, selectedDate),
    listArchivedTodos(user.id, today),
  ]);

  const activeTodos = todos.filter((todo) => !todo.completed && !todo.skipped);
  const skippedTodos = todos.filter((todo) => !todo.completed && todo.skipped);
  const completedTodos = todos.filter((todo) => todo.completed);
  const serialize = (items: typeof todos): TodoItemData[] =>
    items.map((todo) => ({
      id: todo.id,
      title: todo.title,
      completed: todo.completed,
      skipped: todo.skipped,
      date: todo.date,
      sortOrder: todo.sortOrder,
      createdAt: todo.createdAt.toISOString(),
      remindAt: todo.remindAt?.toISOString() ?? null,
      remindedAt: todo.remindedAt?.toISOString() ?? null,
      repeatUntilCompleted: todo.repeatUntilCompleted,
      inTimetable: todo.inTimetable,
      startTime: todo.startTime,
      endTime: todo.endTime,
      note: todo.note,
    }));

  const isToday = selectedDate === today;
  const previousDate = addDays(selectedDate, -1);
  const nextDate = addDays(selectedDate, 1);

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 p-4 pb-28">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Việc cần làm</h1>
          <p className="text-sm text-foreground/50">{isToday ? "Hôm nay" : formatDateVi(selectedDate)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link
            href={`/todos/week?week=${selectedDate}`}
            aria-label="Thời khoá biểu tuần"
            className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-brand-dark transition-colors hover:bg-indigo-50"
          >
            <CalendarDays className="size-5" />
            Lịch tuần
          </Link>
          <Link
            href="/todos/stats"
            aria-label="Xem thống kê"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
          >
            <ChartColumn className="size-5" />
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/todos?date=${previousDate}`}
            aria-label="Ngày trước"
            className="flex size-9 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">{formatDateVi(selectedDate)}</p>
            {!isToday && <Link href="/todos" className="text-xs text-brand-dark underline underline-offset-2">Về hôm nay</Link>}
          </div>
          <Link
            href={`/todos?date=${nextDate}`}
            aria-label="Ngày sau"
            className="flex size-9 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
          >
            <ChevronRight className="size-5" />
          </Link>
        </div>
        {/* Ô type="date" luôn render ở 16px (rule chống zoom của iOS trong globals.css),
            nên để nhãn trên một dòng riêng thay vì nhồi chung một hàng cho đỡ chật. */}
        <form action="/todos" method="GET" className="mt-2.5 space-y-1.5 border-t border-indigo-950/5 pt-2.5">
          <label htmlFor="todo-date" className="block text-[11px] text-foreground/45">
            Chọn ngày khác, kể cả ngày trong tương lai
          </label>
          <div className="flex items-center gap-2">
            <input
              id="todo-date"
              type="date"
              name="date"
              defaultValue={selectedDate}
              className="min-w-0 flex-1 rounded-lg border border-indigo-950/10 bg-white px-3 py-2 text-foreground"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-brand-dark transition-colors hover:bg-indigo-100"
            >
              Mở
            </button>
          </div>
        </form>
      </div>

      {/* Chỉ nhập tên việc. Việc mới mặc định không có hẹn giờ, muốn nhắc thì
          chạm vào việc trong danh sách bên dưới để đặt. */}
      <form action={createTodo} className="rounded-2xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5">
        <input type="hidden" name="date" value={selectedDate} />
        <div className="flex items-center gap-2">
          <input
            name="title"
            placeholder="Thêm việc cho ngày này..."
            required
            className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-foreground/35"
          />
          <button type="submit" aria-label="Thêm việc" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm shadow-indigo-300 transition-colors hover:bg-brand-dark">
            <Plus className="size-4.5" strokeWidth={2.5} />
          </button>
        </div>
      </form>

      {activeTodos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-indigo-950/15 bg-white/60 px-6 py-10 text-center">
          <ListTodo className="size-7 text-foreground/25" />
          <p className="text-sm text-foreground/50">Chưa có việc cần làm cho ngày này.</p>
        </div>
      ) : (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Cần làm ({activeTodos.length})</h2>
          <p className="text-[11px] text-foreground/40">Kéo tay nắm để sắp xếp ưu tiên, chạm vào tên việc để hẹn giờ nhắc.</p>
          <TodoList initialItems={serialize(activeTodos)} date={selectedDate} reorderable />
        </section>
      )}

      {skippedTodos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Đã bỏ qua ({skippedTodos.length})</h2>
          <TodoList initialItems={serialize(skippedTodos)} date={selectedDate} />
        </section>
      )}

      {completedTodos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Đã xong ({completedTodos.length})</h2>
          <TodoList initialItems={serialize(completedTodos)} date={selectedDate} />
        </section>
      )}

      {isToday && archivedTodos.length > 0 && (
        <details className="rounded-2xl border border-amber-900/10 bg-amber-50/50 p-3">
          <summary className="cursor-pointer text-sm font-medium text-amber-900">
            Việc chưa xong từ ngày trước ({archivedTodos.length})
          </summary>
          <p className="mb-3 mt-2 text-xs text-amber-900/60">Các việc quá ngày được lưu ở đây, kèm ngày dự kiến và ngày tạo. Mở ngày của việc để xem hoặc sắp xếp lại.</p>
          <TodoList initialItems={serialize(archivedTodos)} date={selectedDate} showAssignedDate />
        </details>
      )}
    </main>
  );
}
