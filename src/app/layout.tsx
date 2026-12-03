import type { Metadata } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";

const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sarabun",
});

export const metadata: Metadata = {
  title: "ระบบติดตามโครงการกีฬา 329 พญาไพรเกมส์ 2027",
  description:
    "ระบบติดตามความคืบหน้าโครงการจัดการแข่งขันกีฬา 329 ชาวจีนยูนนานต้านภัยยาเสพติด พญาไพรเกมส์ 2027 แบบ Weighted Milestone Tracking และ Kanban Board",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={sarabun.variable}>
      <body className="font-sans antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
