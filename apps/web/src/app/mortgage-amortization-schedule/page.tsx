import { LoanCalculator } from '@/components/calculator/LoanCalculator';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS['mortgage-amortization-schedule']!;

export const metadata = pageMetadata(landing);

export default function Page() {
  return (
    <LandingPage landing={landing}>
      <LoanCalculator variant="schedule" example={landing.example} />
    </LandingPage>
  );
}
