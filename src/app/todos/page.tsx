import Link from "next/link";
import { ChartColumn, ChevronLeft, ChevronRight, ListTodo, Plus } from "lucide-react";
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
        <Link
          href="/todos/stats"
          aria-label="Xem thống kê"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
        >
          <ChartColumn className="size-5" />
        </Link>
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
        <form action="/todos" method="GET" className="mt-2 flex items-center gap-2 border-t border-indigo-950/5 pt-2">
          <label htmlFor="todo-date" className="min-w-0 flex-1 text-xs text-foreground/45">Chọn ngày, kể cả ngày tương lai</label>
          <input id="todo-date" type="date" name="date" value={selectedDate} className="rounded-lg border border-indigo-950/10 bg-white px-2 py-1.5 text-xs text-foreground" />
          <button type="submit" className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-brand-dark hover:bg-indigo-100">Mở</button>
        </form>
      </div>

      <form action={createTodo} className="space-y-3 rounded-2xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5">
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
        <div className="grid grid-cols-2 gap-2 border-t border-indigo-950/5 pt-2">
          <label className="text-[11px] text-foreground/50">
            Hoặc hẹn giờ cụ thể
            <input type="datetime-local" name="remindAt" className="mt-1 block w-full rounded-lg border border-indigo-950/10 bg-white px-2 py-1.5 text-xs text-foreground" />
          </label>
          <label className="text-[11px] text-foreground/50">
            Hoặc nhắc sau
            <select name="remindAfter" defaultValue="" className="mt-1 block w-full rounded-lg border border-indigo-950/10 bg-white px-2 py-[7px] text-xs text-foreground">
              <option value="">Không nhắc</option>
              <option value="30">30 phút</option>
              <option value="60">1 giờ</option>
            </select>
          </label>
        </div>
        <p className="text-[11px] text-foreground/35">Giờ hẹn được tính theo giờ Việt Nam. Nhắc sau sẽ tính từ lúc tạo việc.</p>
      </form>

      {activeTodos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-indigo-950/15 bg-white/60 px-6 py-10 text-center">
          <ListTodo className="size-7 text-foreground/25" />
          <p className="text-sm text-foreground/50">Chưa có việc cần làm cho ngày này.</p>
        </div>
      ) : (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Cần làm — kéo để sắp xếp ưu tiên ({activeTodos.length})</h2>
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
