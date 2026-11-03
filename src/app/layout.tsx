import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { PageviewTracker } from "@/components/analytics";
import { ToastProvider } from "@/components/toast";
import { plausibleConfig } from "@/lib/analytics/sender";
import { config } from "@/lib/config";
import { SITE_DESCRIPTION, SITE_NAME, shareTags } from "@/lib/share-metadata";
import { THEME_COOKIE, parseTheme, themeColor } from "@/lib/theme";
import { appFont } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(config.appUrl),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  ...shareTags(SITE_NAME, SITE_DESCRIPTION),
  icons: { apple: "/icons/apple-touch-icon.png" },
};

async function currentTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: themeColor(await currentTheme()),
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await currentTheme();
  return (
    <html lang="fa" dir="rtl" data-theme={theme} data-analytics={plausibleConfig() ? "on" : undefined} className={`${appFont.variable} h-full antialiased`}>
      <body className="min-h-full">
        <PageviewTracker />
        <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-page">
          <ToastProvider>{children}</ToastProvider>
        </div>
      </body>
    </html>
  );
}
