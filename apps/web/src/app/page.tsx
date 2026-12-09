import { LoanCalculator } from '@/components/calculator/LoanCalculator';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS.home!;

export const metadata = {
  ...pageMetadata(landing),
  // The home page keeps the full title without the site-name suffix.
  title: { absolute: `${landing.title} | Amortization Calculator Pro` },
};

export default function HomePage() {
  return (
    <LandingPage landing={landing}>
      <LoanCalculator />
    </LandingPage>
  );
}
