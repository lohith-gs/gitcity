import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GitCity",
  description:
    "Visualize any public GitHub repository as a low poly 3D city. Every file is a building; every commit makes it grow.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-night text-white antialiased">{children}</body>
    </html>
  );
}
