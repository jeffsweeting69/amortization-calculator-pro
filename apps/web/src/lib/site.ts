import type { Metadata } from 'next';

export const SITE_NAME = 'Amortization Calculator Pro';

/**
 * The public address of the site, set at build time with NEXT_PUBLIC_SITE_URL
 * (for example https://www.example.com). Until a domain is chosen it is empty, and canonical
 * links and the sitemap are left out rather than pointing at a wrong host.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '') || null;

export function pageMetadata({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}): Metadata {
  return {
    title,
    description,
    ...(SITE_URL
      ? {
          metadataBase: new URL(SITE_URL),
          alternates: { canonical: path },
        }
      : {}),
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title,
      description,
      locale: 'en_US',
      ...(SITE_URL ? { url: `${SITE_URL}${path}` } : {}),
    },
    twitter: { card: 'summary', title, description },
  };
}
