import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Novel Translation Portal · စာအုပ်ဘာသာပြန်',
  description: 'Chinese to Burmese novel translation portal · Powered by Gemini AI',
  icons: { icon: '/favicon.ico' }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        {/* Google Fonts — Inter + Noto Sans Myanmar */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Myanmar:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
