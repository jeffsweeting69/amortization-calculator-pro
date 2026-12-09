import { LoanComparison } from '@/components/tools/LoanComparison';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS['loan-comparison']!;

export const metadata = pageMetadata(landing);

export default function Page() {
  return (
    <LandingPage landing={landing}>
      <LoanComparison />
    </LandingPage>
  );
}
