import { LoanCalculator } from '@/components/calculator/LoanCalculator';

export default function HomePage() {
  return (
    <>
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">
          Free loan and amortization calculator
        </h1>
        <p className="mt-2 text-muted">
          Payment, full schedule, total interest, payoff date and APR for mortgages, auto, personal,
          student and business loans. No sign-up, no email, nothing locked. Change any number and
          everything updates instantly.
        </p>
      </div>
      <LoanCalculator />
    </>
  );
}
