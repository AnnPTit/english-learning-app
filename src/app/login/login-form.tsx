"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { BookOpenText, LoaderCircle } from "lucide-react";
import { signIn, type LoginState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-base font-medium text-white shadow-sm shadow-indigo-300 transition-colors hover:bg-brand-dark disabled:opacity-60"
    >
      {pending && <LoaderCircle className="size-4 animate-spin" />}
      {pending ? "Đang kiểm tra" : "Đăng nhập"}
    </button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(signIn, { error: null });

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white shadow-sm shadow-indigo-300">
          <BookOpenText className="size-7" strokeWidth={2.25} />
        </span>
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-foreground">Học Tiếng Anh</h1>
          <p className="text-sm text-foreground/50">Bạn đăng nhập để xem bộ từ và việc cần làm của mình.</p>
        </div>
      </div>

      <form action={formAction} className="space-y-3 rounded-2xl border border-indigo-950/5 bg-white p-4 shadow-sm shadow-indigo-950/5">
        <input type="hidden" name="next" value={next} />

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs font-medium text-foreground/60">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            required
            className="w-full rounded-xl border border-indigo-950/10 bg-white px-3 py-2.5 text-foreground outline-none transition-colors focus:border-brand"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-xs font-medium text-foreground/60">
            Mật khẩu
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-indigo-950/10 bg-white px-3 py-2.5 text-foreground outline-none transition-colors focus:border-brand"
          />
        </div>

        {state.error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {state.error}
          </p>
        )}

        <SubmitButton />
      </form>
    </main>
  );
}
