import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { RoutesProvider } from "@/context/RoutesContext";
import OptimizingOverlay from "@/components/ui/OptimizingOverlay";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Optima Fleet — Delivery Routes",
  description:
    "Route dashboard for Optima Enterprise truck drivers — view assigned glass delivery orders and optimized, road-following routes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} h-screen w-screen overflow-hidden bg-surface-50 font-sans text-surface-900 antialiased`}>
        <RoutesProvider>
          {children}
          <OptimizingOverlay />
        </RoutesProvider>
      </body>
    </html>
  );
}
