import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Anton, Alegreya_SC, DM_Sans } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/AppShell';

const anton = Anton({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-anton',
  display: 'swap',
});

const duskenFallback = Alegreya_SC({
  weight: ['500', '700', '800'],
  subsets: ['latin'],
  variable: '--font-dusken-fallback',
  display: 'swap',
});

const dmSans = DM_Sans({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Social Media Organiser | NousKūn Brandlabs',
  description:
    'NousKūn Brandlabs internal operating system to plan, produce, collaborate, and schedule Instagram content for clients.',
  icons: {
    icon: '/brand/nouskun-mark.jpg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${duskenFallback.variable} ${dmSans.variable}`}
    >
      <body className="bg-[#FDF7E1] text-[#04153B] antialiased min-h-screen">
        <Suspense fallback={<div className="min-h-screen bg-[#FDF7E1]" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
