import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { BottomNav } from "@/components/bottom-nav";
import { ViewportHeightFix } from "@/components/viewport-height-fix";
import { getSessionUser } from "@/lib/current-user";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Học Tiếng Anh",
  description: "Web app học tiếng Anh cho gia đình",
  icons: {
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Học Tiếng Anh",
  },
  other: {
    // Next.js chỉ tự sinh "mobile-web-app-capable" (chuẩn mới). Thêm tag
    // Apple cũ để splash screen vẫn hoạt động trên các bản iOS trước 26.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Thanh trên và thanh tab dưới chỉ có nghĩa khi đã đăng nhập. Nhờ vậy màn
  // đăng nhập dùng chung layout này mà vẫn hiện ra trống trải, không cần tách
  // thành một route group riêng.
  const user = await getSessionUser();

  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-[var(--app-height)] antialiased`}
    >
      <body className="flex h-[var(--app-height)] flex-col overflow-y-auto">
        <ViewportHeightFix />
        <Providers>
          {user && <Header userName={user.name} />}
          {children}
          {user && <BottomNav />}
        </Providers>
      </body>
    </html>
  );
}
