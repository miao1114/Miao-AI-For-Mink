import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SWRegister } from '@/components/SWRegister';
import { ViewportHeight } from '@/components/ViewportHeight';

export const metadata: Metadata = {
  title: 'Miao AI',
  description: 'Bạn trai AI văn phong ngôn tình Hàn – Trung dành riêng cho em',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Miao AI',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#FFF8F3',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="bg-cream text-ink">
        <SWRegister />
        <ViewportHeight />
        <div className="mx-auto w-full max-w-[480px] app-shell flex flex-col bg-cream shadow-[0_0_50px_rgba(249,168,212,0.18)] relative overflow-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
