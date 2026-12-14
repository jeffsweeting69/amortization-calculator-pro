'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { PRIMARY_NAV } from '@/lib/nav';

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="border-b border-border-button-default bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-heading text-lg font-semibold text-primary"
        >
          <span
            aria-hidden
            className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-sm text-white"
          >
            AC
          </span>
          Amortization Calculator Pro
        </Link>
        <button
          type="button"
          className="rounded-lg border border-border-button-default px-3 py-1.5 text-sm lg:hidden"
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen((v) => !v)}
        >
          Menu
        </button>
      </div>
      <nav
        id="primary-nav"
        aria-label="Primary"
        className={`${open ? 'block' : 'hidden'} border-t border-border-button-default lg:block`}
      >
        <ul className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-2 sm:px-6 lg:flex-row lg:flex-wrap lg:gap-2">
          {PRIMARY_NAV.map((item) => {
            if (item.comingInPhase) {
              return (
                <li key={item.href}>
                  <span
                    className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted"
                    title={`Planned for phase ${item.comingInPhase}`}
                  >
                    {item.label}
                    <span className="rounded bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted">
                      Soon
                    </span>
                  </span>
                </li>
              );
            }
            const active =
              pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`block rounded-lg px-3 py-1.5 text-sm font-medium ${
                    active ? 'bg-primary text-white' : 'text-ink hover:bg-background'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
