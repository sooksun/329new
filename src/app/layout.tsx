import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&display=swap"
        />
      </head>
      <body className="font-sans antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
