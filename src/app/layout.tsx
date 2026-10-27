import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/toast";
import { appFont } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "باهم بریم", template: "%s · باهم بریم" },
  description: "جاهایی که می‌خوایم با هم بریم، دیگه یادمون نمی‌ره",
  applicationName: "باهم بریم",
  appleWebApp: { capable: true, title: "باهم بریم", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#fff4e8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${appFont.variable} h-full antialiased`}>
      <body className="min-h-full">
        <div className="app-shell mx-auto min-h-dvh w-full max-w-[430px] sm:shadow-[0_0_48px_rgb(43_27_20/0.12)]">
          <ToastProvider>{children}</ToastProvider>
        </div>
      </body>
    </html>
  );
}
