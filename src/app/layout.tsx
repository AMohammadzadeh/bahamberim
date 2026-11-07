import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { PageviewTracker } from "@/components/analytics";
import { InstallEventCatcher } from "@/components/install-prompt";
import { SessionEvent } from "@/components/session-event";
import { ToastProvider } from "@/components/toast";
import { plausibleConfig } from "@/lib/analytics/sender";
import { config } from "@/lib/config";
import { recordLanding } from "@/lib/product-event-request";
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
  await recordLanding();
  return (
    <html lang="fa" dir="rtl" data-theme={theme} data-analytics={plausibleConfig() ? "on" : undefined} className={`${appFont.variable} h-full antialiased`}>
      <head>
        {/* Chrome fires its install event once per page load, often before React hydrates; park it for InstallEventCatcher (#136) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installEvent=e});`,
          }}
        />
      </head>
      <body className="min-h-full">
        <PageviewTracker />
        <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-page">
          <ToastProvider>{children}</ToastProvider>
          <InstallEventCatcher />
          {config.productEvents ? <SessionEvent /> : null}
        </div>
      </body>
    </html>
  );
}
