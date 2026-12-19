import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./portal-theme.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Homework Portal",
  description:
    "Bài luyện và bài tập thực hành cho sinh viên và giáo viên.",

};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${jakarta.variable} h-full antialiased`}>
      <body className={`${jakarta.className} min-h-full`}>{children}</body>
    </html>
  );
}
