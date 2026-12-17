import type { Metadata, Viewport } from "next";
// Fonts are self-hosted (served from this app's own /_next/static, cached as immutable): no
// render-blocking request to Google, no extra connections. Each file declares unicode-range
// subsets, so a phone only downloads the Arabic/Latin parts it actually renders.
import "@fontsource/amiri/400.css";
import "@fontsource/amiri/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/lora/500.css";
import "@fontsource/lora/600.css";
import "./globals.css";
import Providers from "@/components/Providers";
import Shell from "@/components/Shell";
import ThemeScript from "@/components/ThemeScript";

export const metadata: Metadata = {
  title: { default: "حِكَمُ الحِكْمَةِ | Intisari Kebijaksanaan", template: "%s | حِكَمُ الحِكْمَةِ" },
  description: "Portal Ilmu & Talaqqi — nota Dars Sahih al-Bukhari, Sahih Muslim, Fawaid Zahabiyyah, Dars Syeikhuna dan Podcast Hikmah.",
  manifest: "/manifest.json",
  applicationName: "Intisari Kebijaksanaan",
  appleWebApp: { capable: true, title: "حِكَمُ الحِكْمَةِ", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon-192.png", type: "image/png" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#121519",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ms" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="font-sans antialiased">
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
        <script
          dangerouslySetInnerHTML={{
            // The ?v= makes every deployment a new worker URL → browsers install it immediately.
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}',{updateViaCache:'none'}).catch(function(){})})}`,
          }}
        />
      </body>
    </html>
  );
}
