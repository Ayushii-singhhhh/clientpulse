import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import AuthenticatedShell from "@/components/AuthenticatedShell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "ClientPulse — Personal CRM & Smart Task Manager",
  description:
    "Personal CRM and Smart Task Manager built with Next.js, MongoDB, Auth.js, and Gemini.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ClientPulse",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09090b",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-zinc-950 text-zinc-100 font-sans">
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{if(localStorage.getItem("clientpulse.sidebarCollapsed")==="true"){document.documentElement.dataset.sidebarCollapsed="true";}}catch(e){}',
          }}
        />
        <Suspense
          fallback={
            <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950" />
          }
        >
          <AuthenticatedShell>{children}</AuthenticatedShell>
        </Suspense>
      </body>
    </html>
  );
}
4