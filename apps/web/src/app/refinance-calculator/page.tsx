import { RefinanceCalculator } from '@/components/tools/RefinanceCalculator';
import { LandingPage } from '@/components/seo/Landing';
import { LANDINGS } from '@/lib/seo';
import { pageMetadata } from '@/lib/site';

const landing = LANDINGS['refinance-calculator']!;

export const metadata = pageMetadata(landing);

export default function Page() {
  return (
    <LandingPage landing={landing}>
      <RefinanceCalculator />
    </LandingPage>
  );
}
