import Link from "next/link";
import { BookOpenText, LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";

export function Header({ userName }: { userName: string }) {
  const firstName = userName.split(" ").at(-1) ?? userName;

  return (
    <header className="sticky top-0 z-10 border-b border-indigo-950/5 bg-white/80 px-4 py-3 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-md items-center gap-3">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white shadow-sm shadow-indigo-300">
            <BookOpenText className="size-4.5" strokeWidth={2.25} />
          </span>
          <span className="truncate font-semibold tracking-tight text-foreground">
            Học Tiếng Anh
          </span>
        </Link>

        <form action={signOut}>
          <button
            type="submit"
            aria-label={`Đăng xuất khỏi tài khoản ${userName}`}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-foreground/45 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
          >
            <span className="max-w-24 truncate">{firstName}</span>
            <LogOut className="size-4 shrink-0" />
          </button>
        </form>
      </div>
    </header>
  );
}
