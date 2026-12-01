import Link from "next/link";
import {
  CheckSquare,
  Square,
  Trash2,
  ListTodo,
  Plus,
  ChartColumn,
  CircleOff,
  RotateCcw,
} from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { listTodos } from "@/lib/todos";
import { createTodo, toggleTodo, toggleTodoSkipped, deleteTodo } from "./actions";

export const dynamic = "force-dynamic";

export default async function TodosPage() {
  const user = await getCurrentUser();
  const todos = await listTodos(user.id);
  const activeTodos = todos.filter((todo) => !todo.completed && !todo.skipped);
  const completedTodos = todos.filter((todo) => todo.completed);
  const skippedTodos = todos.filter((todo) => !todo.completed && todo.skipped);

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 p-4 pb-28">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Việc cần làm</h1>
          <p className="text-sm text-foreground/50">Tất cả việc chưa hoàn thành.</p>
        </div>
        <Link href="/todos/stats" aria-label="Xem thống kê" className="flex size-9 shrink-0 items-center justify-center rounded-xl text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark">
          <ChartColumn className="size-5" />
        </Link>
      </div>

      <form action={createTodo} className="flex items-center gap-2 rounded-2xl border border-indigo-950/5 bg-white p-2 pl-4 shadow-sm shadow-indigo-950/5">
        <input name="title" placeholder="Thêm việc cần làm..." required className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-foreground/35" />
        <button type="submit" aria-label="Thêm" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-sm shadow-indigo-300 transition-colors hover:bg-brand-dark">
          <Plus className="size-4.5" strokeWidth={2.5} />
        </button>
      </form>

      {activeTodos.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-indigo-950/15 bg-white/60 px-6 py-12 text-center">
          <ListTodo className="size-7 text-foreground/25" />
          <p className="text-sm text-foreground/50">Không còn việc nào cần làm. Bạn có thể thêm việc mới ở trên.</p>
        </div>
      )}

      {activeTodos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Cần làm ({activeTodos.length})</h2>
          <ul className="space-y-2">{activeTodos.map((todo) => <TodoRow key={todo.id} todo={todo} />)}</ul>
        </section>
      )}

      {skippedTodos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Đã bỏ qua ({skippedTodos.length})</h2>
          <ul className="space-y-2">{skippedTodos.map((todo) => <TodoRow key={todo.id} todo={todo} />)}</ul>
        </section>
      )}

      {completedTodos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground/40 uppercase">Đã xong ({completedTodos.length})</h2>
          <ul className="space-y-2">{completedTodos.map((todo) => <TodoRow key={todo.id} todo={todo} />)}</ul>
        </section>
      )}
    </main>
  );
}

function TodoRow({ todo }: { todo: { id: string; title: string; completed: boolean; skipped: boolean } }) {
  return (
    <li className="flex items-center gap-2 rounded-xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5">
      <form action={toggleTodo.bind(null, todo.id)}>
        <button type="submit" aria-label={todo.completed ? "Đánh dấu chưa xong" : "Đánh dấu đã xong"} className={`flex size-6 shrink-0 items-center justify-center rounded-md transition-colors ${todo.completed ? "text-brand-dark" : "text-foreground/25 hover:text-brand"}`}>
          {todo.completed ? <CheckSquare className="size-5" /> : <Square className="size-5" />}
        </button>
      </form>
      <p className={`min-w-0 flex-1 truncate text-sm ${todo.completed ? "text-foreground/35 line-through" : todo.skipped ? "text-foreground/40" : "text-foreground"}`}>
        {todo.title}
      </p>
      {!todo.completed && (
        <form action={toggleTodoSkipped.bind(null, todo.id)}>
          <button type="submit" aria-label={todo.skipped ? "Đưa việc trở lại danh sách cần làm" : "Bỏ qua việc này"} title={todo.skipped ? "Đưa lại vào danh sách" : "Bỏ qua"} className="flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/30 transition-colors hover:bg-amber-50 hover:text-amber-600">
            {todo.skipped ? <RotateCcw className="size-4" /> : <CircleOff className="size-4" />}
          </button>
        </form>
      )}
      <form action={deleteTodo.bind(null, todo.id)}>
        <button type="submit" aria-label="Xóa" className="flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/25 transition-colors hover:bg-red-50 hover:text-red-600">
          <Trash2 className="size-4" />
        </button>
      </form>
    </li>
  );
}
