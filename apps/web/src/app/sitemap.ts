import type { MetadataRoute } from 'next';
import { ALL_ROUTES } from '@/lib/routes';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

/** Empty until NEXT_PUBLIC_SITE_URL is set: a sitemap needs absolute addresses on the real host. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];
  return ALL_ROUTES.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: 'monthly',
    priority: path === '/' ? 1 : path.startsWith('/learn/') ? 0.6 : 0.8,
  }));
}
