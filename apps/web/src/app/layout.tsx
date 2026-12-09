import type { Metadata, Viewport } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/roboto-mono/400.css';
import '@fontsource/roboto-mono/500.css';
import './globals.css';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SaveScenarioBar } from '@/components/saved/SaveScenarioBar';

export const metadata: Metadata = {
  title: {
    default:
      'Free Amortization Calculator: payments, schedules and APR | Amortization Calculator Pro',
    template: '%s | Amortization Calculator Pro',
  },
  description:
    'Free professional loan calculator. Payment, full amortization schedule, total interest, payoff date and Regulation Z APR. No registration, no paywalls; calculations run in your browser.',
  applicationName: 'Amortization Calculator Pro',
};

export const viewport: Viewport = { themeColor: '#006D77', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US">
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <SaveScenarioBar />
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
