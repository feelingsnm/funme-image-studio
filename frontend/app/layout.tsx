import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Funme Image Studio v2",
  description: "模块化 AI 出图工作台",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="bg-bg">
      <body className="min-h-screen text-fg">{children}</body>
    </html>
  );
}
