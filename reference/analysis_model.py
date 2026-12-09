"""Independent reference for the Phase 4 analyses: refinance, housing costs and PMI, loan term,
target payoff date, affordability and debt payoff.

Loan schedules come from reference_model.run (exact arithmetic, written separately from the
TypeScript engine). Everything else here is implemented from the written method in
docs/FINANCIAL_CALCULATION_SPEC.md, without reading the engine's code. Prints JSON to stdout:

    python3 reference/analysis_model.py > reference/analysis_golden.json
"""
import json
import os
import sys
from datetime import date
from decimal import ROUND_CEILING, ROUND_FLOOR, ROUND_HALF_UP, Decimal as D

sys.path.insert(0, os.path.dirname(__file__))
from reference_model import add_months, run  # noqa: E402

CENT = D("0.01")
START, FIRST = "2026-01-01", "2026-02-01"


def money(x: D) -> str:
    return str(x.quantize(CENT, ROUND_HALF_UP))


def loan(**kw):
    case = {"startDate": START, "firstPaymentDate": FIRST, **kw}
    return case, run(case)


def scheduled(rows):
    return [r for r in rows if isinstance(r[0], int)]


def positions(rows, opening: D, upfront: D, received: D, upto: int):
    """paid so far + balance owed - cash received, after each payment number (0 = closing)."""
    by_num, pending = {}, D(0)
    for r in rows:
        if not isinstance(r[0], int):
            pending += D(r[3])
            continue
        by_num[r[0]] = (pending + D(r[3]), D(r[6]))
        pending = D(0)
    n = max(by_num) if by_num else 0
    paid, bal = upfront - received, opening
    out = [paid + bal]
    for k in range(1, upto + 1):
        if k in by_num:
            paid += by_num[k][0]
            bal = by_num[k][1]
        elif k > n:
            bal = D(0)
        out.append(paid + bal)
    return out


def first_ahead(base, chal):
    for k in range(min(len(base), len(chal))):
        if chal[k] <= base[k]:
            return k
    return None


# ---------------------------------------------------------------- refinance

def refinance(c):
    closing = c["closingDate"]
    cd = date.fromisoformat(closing)
    first = add_months(cd, 1, cd.day).isoformat()
    cur_case = {"loanAmount": c["balance"], "annualRatePercent": c["currentRate"], "termMonths": c["remainingMonths"],
                "startDate": closing, "firstPaymentDate": first}
    cur = run(cur_case)
    if D(c.get("currentPayment", "0")) > D(cur["requiredPayment"]):
        cur = run({**cur_case, "paymentOverride": c["currentPayment"]})
    base = D(c["balance"]) + D(c.get("cashOut", "0")) + D(c.get("otherFinanced", "0"))
    fixed = D(c.get("originationFees", "0")) + D(c.get("closingCosts", "0"))
    rate = D(c.get("pointsPercent", "0")) / 100
    financed = c.get("financeCosts", False)
    if financed:
        points = ((base + fixed) / (1 - rate) * rate).quantize(CENT, ROUND_HALF_UP)
    else:
        points = (base * rate).quantize(CENT, ROUND_HALF_UP)
    costs = fixed + points
    new = run({"loanAmount": str(base), "annualRatePercent": c["newRate"], "termMonths": c["newTermMonths"],
               "startDate": closing, "firstPaymentDate": first,
               "originationFees": "0" if financed else str(costs), "financedFees": str(costs) if financed else "0"})
    n_cur, n_new = len(scheduled(cur["rows"])), len(scheduled(new["rows"]))
    horizon = max(n_cur, n_new)
    keep = positions(cur["rows"], D(c["balance"]), D(0), D(0), horizon)
    refi = positions(new["rows"], base + (costs if financed else 0), D(0) if financed else costs,
                     D(c.get("cashOut", "0")) + D(c.get("otherFinanced", "0")), horizon)
    diff = D(cur["regularPayment"]) - D(new["regularPayment"])
    simple = None
    if diff > 0:
        simple = 0 if costs == 0 else int((costs / diff).to_integral_value(ROUND_CEILING))
    return {
        "currentPayment": cur["regularPayment"],
        "currentInterest": money(sum(D(r[4]) for r in cur["rows"])),
        "newPayment": new["regularPayment"],
        "newInterest": money(sum(D(r[4]) for r in new["rows"])),
        "points": money(points),
        "refinanceCosts": money(costs),
        "paymentBreakEvenMonths": simple,
        "breakEvenMonth": first_ahead(keep, refi),
        "lifetimeSavings": money(keep[-1] - refi[-1]),
        "newPayoffDate": scheduled(new["rows"])[-1][1],
    }


# ---------------------------------------------------------------- housing and PMI

def housing(c):
    case, res = loan(loanAmount=c["price"], downPayment=c["down"], annualRatePercent=c["rate"], termMonths=c["termMonths"],
                     **({"recurringExtras": c["extras"]} if c.get("extras") else {}))
    _, original = loan(loanAmount=c["price"], downPayment=c["down"], annualRatePercent=c["rate"], termMonths=c["termMonths"])
    value, loan_amt = D(c["price"]), D(c["price"]) - D(c["down"])
    tax = (value * D(c["taxPercent"]) / 100 / 12).quantize(CENT, ROUND_HALF_UP)
    ins = (D(c["insurance"]) / 12).quantize(CENT, ROUND_HALF_UP)
    applies = D(c["pmiPercent"]) > 0 and loan_amt / value > D("0.8")
    pmi = (loan_amt * D(c["pmiPercent"]) / 100 / 12).quantize(CENT, ROUND_HALF_UP) if applies else D(0)
    rows, orows = scheduled(res["rows"]), scheduled(original["rows"])
    request = auto = None
    if applies:
        request = next((r[0] for r in rows if D(r[6]) <= value * D("0.80")), None)
        at78 = next((r[0] for r in orows if D(r[6]) <= value * D("0.78")), None)
        mid = -(-len(orows) // 2)
        auto = min(at78, mid) if at78 is not None else mid
    pmi_payments = min(auto, len(rows)) if applies else 0
    n = len(rows)
    total_cost = sum(D(r[3]) for r in res["rows"])
    pi = D(res["regularPayment"])
    return {
        "principalAndInterest": money(pi),
        "monthlyTotal": money(pi + tax + ins + pmi + D(c.get("hoa", "0"))),
        "pmiMonthly": money(pmi),
        "pmiRequestAfter": request,
        "pmiAutomaticAfter": auto,
        "pmiTotal": money(pmi * pmi_payments),
        "housingCost": money(total_cost + (tax + ins + D(c.get("hoa", "0"))) * n + pmi * pmi_payments),
    }


# ---------------------------------------------------------------- loan term from a payment

def term_for_payment(c):
    """Smallest whole number of months whose required payment is at most the payment (binary search)."""
    p = D(c["payment"])

    def required(m):
        return D(loan(loanAmount=c["amount"], annualRatePercent=c["rate"], termMonths=m)[1]["requiredPayment"])

    lo, hi = 1, 600
    while lo < hi:
        mid = (lo + hi) // 2
        if required(mid) <= p:
            hi = mid
        else:
            lo = mid + 1
    # The final payment may never be larger than the payment: if rounding makes it so, add a month.
    _, res = loan(loanAmount=c["amount"], annualRatePercent=c["rate"], termMonths=lo, paymentOverride=c["payment"])
    rows = scheduled(res["rows"])
    if D(rows[-1][3]) > p:
        _, res = loan(loanAmount=c["amount"], annualRatePercent=c["rate"], termMonths=lo + 1, paymentOverride=c["payment"])
        rows = scheduled(res["rows"])
    return {"months": len(rows), "finalPayment": rows[-1][3]}


# ---------------------------------------------------------------- target payoff date

def target_extra(c):
    def payoff(extra):
        kw = {"recurringExtras": [{"amount": str(extra), "frequency": "per-payment", "startDate": FIRST}]} if extra > 0 else {}
        _, res = loan(loanAmount=c["amount"], annualRatePercent=c["rate"], termMonths=c["termMonths"], **kw)
        return res["rows"][-1][1]

    if payoff(D(0)) <= c["target"]:
        return {"extra": "0.00"}
    lo, hi = 0, int(D(c["amount"]) * 100)  # cents
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if payoff(D(mid) / 100) <= c["target"]:
            hi = mid
        else:
            lo = mid
    return {"extra": money(D(hi) / 100), "payoffDate": payoff(D(hi) / 100)}


# ---------------------------------------------------------------- affordability

def affordability(c):
    income = D(c["income"])
    budget = min(income * D(c.get("front", "28")) / 100, income * D(c.get("back", "36")) / 100 - D(c.get("debts", "0")))
    down = D(c["down"])

    def cost(price: D) -> D:
        ln = price - down
        pi = D(loan(loanAmount=str(price), downPayment=str(down), annualRatePercent=c["rate"], termMonths=c["termMonths"])[1]["regularPayment"]) if ln > 0 else D(0)
        tax = (price * D(c["taxPercent"]) / 1200).quantize(CENT, ROUND_HALF_UP)
        ins = (D(c["insurance"]) / 12).quantize(CENT, ROUND_HALF_UP)
        pmi = (ln * D(c["pmiPercent"]) / 1200).quantize(CENT, ROUND_HALF_UP) if D(c["pmiPercent"]) > 0 and price > 0 and ln / price > D("0.8") else D(0)
        return pi + tax + ins + pmi + D(c.get("hoa", "0"))

    def best(lo_h, hi_h):
        """Highest multiple of $100 in [lo_h, hi_h] hundreds with cost <= budget (cost rises with price here)."""
        if lo_h > hi_h or cost(D(lo_h) * 100) > budget:
            return None
        while lo_h < hi_h:
            mid = (lo_h + hi_h + 1) // 2
            if cost(D(mid) * 100) <= budget:
                lo_h = mid
            else:
                hi_h = mid - 1
        return D(lo_h) * 100

    edge = int((down / D("0.2") / 100).to_integral_value(ROUND_FLOOR))  # highest price at <= 80% LTV
    first_h = int((down / 100).to_integral_value(ROUND_FLOOR)) + 1
    found = [x for x in (best(first_h, edge), best(edge + 1, 200000)) if x is not None]
    price = max(found) if found else D(0)
    return {"maxPrice": money(price), "totalHousing": money(cost(price))}


# ---------------------------------------------------------------- debt payoff

def debts(c):
    out = {}
    ds = c["debts"]
    for strategy in ("avalanche", "snowball", "minimums"):
        idx = list(range(len(ds)))
        if strategy == "avalanche":
            idx.sort(key=lambda i: (-D(ds[i]["rate"]), D(ds[i]["balance"]), i))
        elif strategy == "snowball":
            idx.sort(key=lambda i: (D(ds[i]["balance"]), -D(ds[i]["rate"]), i))
        bal = [D(x["balance"]) for x in ds]
        interest = [D(0)] * len(ds)
        payoff = [0] * len(ds)
        pool = sum(D(x["min"]) for x in ds) if strategy == "minimums" else D(c["budget"])
        month = 0
        while any(b > 0 for b in bal) and month < 600:
            month += 1
            for i, x in enumerate(ds):
                if bal[i] > 0:
                    it = (bal[i] * D(x["rate"]) / 1200).quantize(CENT, ROUND_HALF_UP)
                    bal[i] += it
                    interest[i] += it
            left = pool
            for i, x in enumerate(ds):
                if bal[i] > 0:
                    p = min(D(x["min"]), bal[i], left)
                    bal[i] -= p
                    left -= p
                    if bal[i] == 0:
                        payoff[i] = month
            if strategy != "minimums":
                for i in idx:
                    if bal[i] > 0 and left > 0:
                        p = min(bal[i], left)
                        bal[i] -= p
                        left -= p
                        if bal[i] == 0:
                            payoff[i] = month
        out[strategy] = {"months": month, "totalInterest": money(sum(interest)), "payoffMonths": payoff}
    return out


CASES = [
    {"id": "refi-rate-drop-cash-costs", "kind": "refinance", "balance": "250000", "currentRate": "7", "remainingMonths": 300,
     "closingDate": "2026-01-01", "newRate": "6", "newTermMonths": 360, "closingCosts": "4000", "pointsPercent": "1"},
    {"id": "refi-financed-costs-15y", "kind": "refinance", "balance": "180000", "currentRate": "6.75", "remainingMonths": 264,
     "closingDate": "2026-03-15", "newRate": "5.5", "newTermMonths": 180, "originationFees": "1200", "closingCosts": "3500",
     "pointsPercent": "0.5", "financeCosts": True},
    {"id": "refi-cash-out", "kind": "refinance", "balance": "300000", "currentRate": "4", "remainingMonths": 330,
     "closingDate": "2026-01-01", "newRate": "6.5", "newTermMonths": 360, "closingCosts": "5000", "cashOut": "50000"},
    {"id": "refi-overpaying-current", "kind": "refinance", "balance": "150000", "currentRate": "8", "remainingMonths": 240,
     "currentPayment": "1500", "closingDate": "2026-01-31", "newRate": "6.25", "newTermMonths": 240, "closingCosts": "3000"},
    {"id": "housing-pmi", "kind": "housing", "price": "400000", "down": "40000", "rate": "6.5", "termMonths": 360,
     "taxPercent": "1.2", "insurance": "1800", "pmiPercent": "0.5", "hoa": "50"},
    {"id": "housing-pmi-with-extras", "kind": "housing", "price": "350000", "down": "17500", "rate": "6", "termMonths": 360,
     "taxPercent": "0.9", "insurance": "1500", "pmiPercent": "0.8",
     "extras": [{"amount": "300", "frequency": "per-payment", "startDate": FIRST}]},
    {"id": "housing-no-pmi", "kind": "housing", "price": "500000", "down": "100000", "rate": "6.25", "termMonths": 360,
     "taxPercent": "1.5", "insurance": "2400", "pmiPercent": "0.5"},
    {"id": "term-car", "kind": "term", "amount": "20000", "rate": "7", "payment": "500"},
    {"id": "term-mortgage", "kind": "term", "amount": "300000", "rate": "6.5", "payment": "2500"},
    {"id": "term-zero-rate", "kind": "term", "amount": "10000", "rate": "0", "payment": "333.33"},
    {"id": "target-20y", "kind": "target", "amount": "200000", "rate": "6", "termMonths": 360, "target": "2046-01-01"},
    {"id": "target-car", "kind": "target", "amount": "30000", "rate": "8", "termMonths": 72, "target": "2029-06-01"},
    {"id": "afford-pmi", "kind": "afford", "income": "10000", "debts": "500", "down": "40000", "rate": "6.5", "termMonths": 360,
     "taxPercent": "1.2", "insurance": "1800", "pmiPercent": "0.5"},
    {"id": "afford-debt-limited", "kind": "afford", "income": "8000", "debts": "1200", "down": "100000", "rate": "6", "termMonths": 360,
     "taxPercent": "1", "insurance": "1200", "pmiPercent": "0.5", "hoa": "100"},
    {"id": "debts-three", "kind": "debts", "budget": "800", "debts": [
        {"balance": "5000", "rate": "22", "min": "150"}, {"balance": "12000", "rate": "7", "min": "300"},
        {"balance": "800", "rate": "27", "min": "35"}]},
    {"id": "debts-order-differs", "kind": "debts", "budget": "1000", "debts": [
        {"balance": "9000", "rate": "24", "min": "250"}, {"balance": "1500", "rate": "12", "min": "50"},
        {"balance": "20000", "rate": "5", "min": "350"}, {"balance": "3000", "rate": "18", "min": "90"}]},
]

KINDS = {"refinance": refinance, "housing": housing, "term": term_for_payment, "target": target_extra,
         "afford": affordability, "debts": debts}

if __name__ == "__main__":
    print(json.dumps([{"input": c, "expected": KINDS[c["kind"]](c)} for c in CASES], indent=1))
