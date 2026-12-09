import { LoanCalculator } from '@/components/calculator/LoanCalculator';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS['extra-payment-calculator']!;

export const metadata = pageMetadata(landing);

export default function Page() {
  return (
    <LandingPage landing={landing}>
      <LoanCalculator variant="extra" />
    </LandingPage>
  );
}
