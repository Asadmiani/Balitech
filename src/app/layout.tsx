import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AnimatedSpiderWebBackground } from "@/components/AnimatedSpiderWebBackground";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "BALITECH IT Management System",
  description: "Enterprise IT Inventory & Asset Management Platform for BALITECH",
  icons: {
    icon: "/assets/balitech-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} min-h-screen bg-[#F4F7FB] font-sans antialiased text-[#172033] dark:bg-[#07111F] dark:text-[#F1F5F9]`}>
        <ThemeProvider>
          <AnimatedSpiderWebBackground />
          <div className="relative z-[1] min-h-screen">{children}</div>
        </ThemeProvider>
      </body>
    </html>
  );
}
