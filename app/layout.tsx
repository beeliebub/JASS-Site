import type { Metadata, Viewport } from "next";
import { Besley, National_Park, Overpass_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { EditModeProvider } from "@/components/admin/edit-mode-context";
import { ToastProvider } from "@/components/admin/toast";
import { ThemeScript } from "@/components/theme/theme-script";
import { ConfirmProvider } from "@/components/ui/dialog";
import { getPickableThemes } from "@/lib/custom-themes";
import { isAdminRole } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { siteConfig } from "@/lib/site-config";
import { getSiteSettings } from "@/lib/site-settings";
import { siteUrl } from "@/lib/site-url";
import { THEME_IDS } from "@/lib/themes";
import "./globals.css";

const display = Besley({ subsets: ["latin"], variable: "--font-besley" });
const text = National_Park({ subsets: ["latin"], variable: "--font-national-park" });
// Only addresses and commands use it, so it doesn't hold up the first look at a page.
const mono = Overpass_Mono({ subsets: ["latin"], variable: "--font-overpass-mono", preload: false });

/** Every page describes itself (lib/page-metadata.ts). This is what is left for one that can't, and the icon of all of them. */
export async function generateMetadata(): Promise<Metadata> {
  // An uploaded icon is named by its own address: another one shows at once, and browsers keep it for good.
  const { faviconUrl } = await getSiteSettings();
  return {
    metadataBase: new URL(siteUrl()),
    title: siteConfig.name,
    description: siteConfig.description,
    icons: { icon: faviconUrl ?? "/favicon.ico", apple: faviconUrl ?? "/apple-icon.png" },
  };
}

/** The empty window before the page arrives is already dark on a dark device. */
export const viewport: Viewport = { colorScheme: "light dark" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [session, settings, ownThemes] = await Promise.all([getSession(), getSiteSettings(), getPickableThemes()]);

  return (
    // The script in the head puts the theme on this element before React takes over, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning data-themes={[...THEME_IDS, ...ownThemes.map(({ key }) => key)].join(" ")} className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <head>
        <ThemeScript />
        {ownThemes.map(({ key, css }) => (
          <style key={key} href={key} precedence="themes">
            {css}
          </style>
        ))}
      </head>
      <body>
        <ToastProvider>
          <ConfirmProvider>
            <EditModeProvider isAdmin={isAdminRole(session?.user?.role)} editingEnabled={settings.editingEnabled}>
              {children}
            </EditModeProvider>
          </ConfirmProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
