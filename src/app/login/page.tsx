import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Đăng nhập",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  // Chỉ nhận đường dẫn nội bộ. Server Action kiểm tra lại lần nữa, đây chỉ là
  // lớp lọc sớm để không in ra một giá trị lạ vào HTML.
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return <LoginForm next={target} />;
}
