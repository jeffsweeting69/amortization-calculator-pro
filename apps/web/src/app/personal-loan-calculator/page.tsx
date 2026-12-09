import { LoanCalculator } from '@/components/calculator/LoanCalculator';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS['personal-loan-calculator']!;

export const metadata = pageMetadata(landing);

export default function Page() {
  return (
    <LandingPage landing={landing}>
      <LoanCalculator variant="loan" example={landing.example} />
    </LandingPage>
  );
}
