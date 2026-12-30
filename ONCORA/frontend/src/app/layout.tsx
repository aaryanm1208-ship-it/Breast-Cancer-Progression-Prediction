import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Breast Cancer Prediction",
  description:
    "Clinical survival modeling, Kaplan-Meier risk stratification, SHAP explainability, and domain-shift auditing by Aaryan Anand Mudvikar, MIT-ADT University, Pune.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F7F8FA] font-sans text-[#09090B]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
