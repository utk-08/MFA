import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Password Manager with MFA",
  description: "Secure password manager with multi-factor authentication",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Check if environment variables are set
  const hasEnvVars =
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return (
    <html lang="en">
      <body className={inter.className}>
        {!hasEnvVars && (
          <div className="fixed top-0 left-0 right-0 bg-yellow-500 text-yellow-900 p-2 text-center text-sm z-50">
            ⚠️ Supabase environment variables not configured. Please set up your .env.local file.
            <a href="/env-check" className="underline ml-2">Click here for setup instructions</a>
          </div>
        )}
        {children}
      </body>
    </html>
  );
}

