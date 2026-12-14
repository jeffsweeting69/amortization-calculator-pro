import Link from 'next/link';
import { SECONDARY_NAV } from '@/lib/nav';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border-button-default bg-surface">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm sm:px-6 md:grid-cols-2">
        <nav aria-label="Secondary">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {SECONDARY_NAV.map((item) =>
              item.comingInPhase ? (
                <li key={item.href} className="text-muted">
                  {item.label} <span className="text-xs">(soon)</span>
                </li>
              ) : (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
        <div className="space-y-2 text-muted">
          <p>
            Free to use. No registration, no email, no paywalls. Every calculation runs in your
            browser; your loan details are never sent to us.
          </p>
          <p>
            Results are estimates for education and planning, not lender data or financial advice.
            Your lender&apos;s disclosures and statements are the official figures.
          </p>
        </div>
      </div>
    </footer>
  );
}
