"""
Independent reference implementation of the Phase 1 loan methods, written separately
from the TypeScript engine (Python standard library only: decimal, datetime, calendar).

It produces golden schedules in cases.json that the engine's tests must match to the cent.
Run:  python3 reference/reference_model.py > reference/golden.json
"""
import calendar
import json
from datetime import date, timedelta
from fractions import Fraction as F
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_HALF_EVEN, ROUND_UP, ROUND_DOWN, getcontext

getcontext().prec = 50
CENT = D("0.01")
ROUND = {"half-up": ROUND_HALF_UP, "half-even": ROUND_HALF_EVEN, "up": ROUND_UP, "down": ROUND_DOWN}
PPY = {"weekly": 52, "biweekly": 26, "semimonthly": 24, "monthly": 12, "quarterly": 4, "semiannual": 2, "annual": 1}
MONTHS = {"monthly": 1, "quarterly": 3, "semiannual": 6, "annual": 12}
DAYS = {"weekly": 7, "biweekly": 14}


def iso(x: date) -> str:
    return x.isoformat()


def add_months(x: date, n: int, day: int) -> date:
    total = x.year * 12 + (x.month - 1) + n
    y, m = divmod(total, 12)
    m += 1
    return date(y, m, min(day, calendar.monthrange(y, m)[1]))


def schedule_dates(first: date, count: int, freq: str):
    out = []
    if freq in DAYS:
        return [first + timedelta(days=DAYS[freq] * k) for k in range(count)]
    if freq in MONTHS:
        last_day = first.day == calendar.monthrange(first.year, first.month)[1]
        anchor = 31 if last_day else first.day
        return [add_months(first, MONTHS[freq] * k, anchor) for k in range(count)]
    # semimonthly: the first payment's day and the day 15 later
    for k in range(count):
        half, second = divmod(k, 2)
        if not second:
            out.append(add_months(date(first.year, first.month, 1), half, first.day))
        elif first.day <= 15:
            out.append(add_months(date(first.year, first.month, 1), half, first.day + 15))
        else:
            out.append(add_months(date(first.year, first.month, 1), half + 1, first.day - 15))
    return out


def d30360(a: date, b: date) -> int:
    # Whole months on a monthly due-date series count 30 days each (no short February).
    months = 12 * (b.year - a.year) + (b.month - a.month)
    if months >= 1 and (add_months(a, months, a.day) == b or add_months(b, -months, b.day) == a):
        return 30 * months
    d1, d2 = a.day, b.day
    a_feb = a.month == 2 and d1 == calendar.monthrange(a.year, 2)[1]
    b_feb = b.month == 2 and d2 == calendar.monthrange(b.year, 2)[1]
    if a_feb and b_feb:
        d2 = 30
    if a_feb:
        d1 = 30
    if d2 == 31 and d1 >= 30:
        d2 = 30
    if d1 == 31:
        d1 = 30
    return 360 * (b.year - a.year) + 30 * (b.month - a.month) + (d2 - d1)


def year_fraction(a: date, b: date, dc: str) -> F:
    """Exact rational fraction of a year."""
    if dc == "30/360":
        return F(d30360(a, b), 360)
    if dc == "actual/365":
        return F((b - a).days, 365)
    if dc == "actual/360":
        return F((b - a).days, 360)
    # actual/actual ISDA: split the range at each January 1
    total = F(0)
    cur = a
    while cur < b:
        nxt = min(b, date(cur.year + 1, 1, 1))
        total += F((nxt - cur).days, 366 if calendar.isleap(cur.year) else 365)
        cur = nxt
    return total


def round_exact(x: F, mode) -> D:
    """Round an exact rational to the cent. Converting with enough digits keeps ties exact."""
    q = D(x.numerator) / D(x.denominator)
    exact = F(q) == x
    if not exact:
        # Not a terminating decimal, so it cannot be a tie; 50 digits decide it.
        return q.quantize(CENT, mode)
    return q.quantize(CENT, mode)


def years_between(start: date, d: date) -> int:
    y = 0
    while add_months(start, 12 * (y + 1), start.day) <= d:
        y += 1
    return y


def expand_extras(case, due_dates):
    """Dated extra principal payments, sorted by date (stable)."""
    horizon = due_dates[-1]
    out = []
    for x in case.get("recurringExtras", []):
        base = D(x["amount"])
        if base <= 0:
            continue
        start = date.fromisoformat(x["startDate"])
        end = min(date.fromisoformat(x["endDate"]), horizon) if x.get("endDate") else horizon
        freq = x.get("frequency", "per-payment")
        if freq == "per-payment":
            ds = [dd for dd in due_dates if start <= dd <= end]
        else:
            ds = []
            k = 0
            while True:
                dd = schedule_dates(start, k + 1, freq)[k]
                if dd > end:
                    break
                ds.append(dd)
                k += 1
        kind = x.get("increaseKind", "none")
        inc = D(x.get("increaseValue", "0"))
        for dd in ds:
            years = 0 if kind == "none" else years_between(start, dd)
            amt = base
            if kind == "amount":
                amt = base + inc * years
            elif kind == "percent":
                amt = (base * (1 + inc / 100) ** years).quantize(CENT, ROUND_HALF_UP)
            out.append((dd, amt.quantize(CENT, ROUND_HALF_UP)))
    for x in case.get("oneTimeExtras", []):
        amt = D(x["amount"]).quantize(CENT, ROUND_HALF_UP)
        dd = date.fromisoformat(x["date"])
        if amt > 0 and dd <= horizon:
            out.append((dd, amt))
    return sorted(out, key=lambda e: e[0])  # Python's sort is stable


def run_v2(case):
    rate = D(case["annualRatePercent"]) / 100
    freq = case.get("frequency", "monthly")
    method = case.get("accrualMethod", "standard")
    dc = case.get("dayCount", "actual/365")
    iround = ROUND[case.get("interestRounding", "half-up")]
    start = date.fromisoformat(case["startDate"])
    first = date.fromisoformat(case["firstPaymentDate"])
    grace = case.get("gracePeriodMonths", 0)
    principal = D(case["loanAmount"]) - D(case.get("downPayment", "0"))
    opening = principal + D(case.get("financedFees", "0"))
    balloon = D(case.get("balloonAmount", "0"))
    n = round(case["termMonths"] * PPY[freq] / 12)

    def frac(a, b):
        if method == "standard":
            return F(1, PPY[freq])
        if method == "monthly-30-360":
            return F(d30360(a, b), 360)
        return year_fraction(a, b, dc)

    rate_q = F(case["annualRatePercent"]) / 100

    def interest_on(balance: D, f: F) -> D:
        return round_exact(F(balance) * rate_q * f, iround)

    amort_start = add_months(start, grace, start.day) if grace else start
    cap = D(0)
    if grace:
        g = F(grace, 12) if method == "standard" else frac(start, amort_start)
        cap = interest_on(opening, g)
    bal0 = opening + cap
    dates = schedule_dates(first, n, freq)
    fracs = [frac(amort_start if i == 0 else dates[i - 1], dt) for i, dt in enumerate(dates)]

    if method == "standard" and rate != 0:
        # Closed-form annuity with a balloon: A = (P - B v^n) r / (1 - v^n)
        r = rate / PPY[freq]
        v_n = (1 + r) ** -n
        exact = (bal0 - balloon * v_n) * r / (1 - v_n)
    elif rate == 0:
        exact = (bal0 - balloon) / n
    else:
        # Discount every payment back through the actual per-period growth factors.
        growth = D(1)
        pv_unit = D(0)
        for f in fracs:
            growth *= 1 + rate * D(f.numerator) / D(f.denominator)
            pv_unit += 1 / growth
        exact = (bal0 - balloon / growth) / pv_unit
    required = exact.quantize(CENT, ROUND_UP if case.get("paymentRounding") == "up" else ROUND_HALF_UP)
    override = D(case.get("paymentOverride", "0") or "0")
    payment = override if override > required else required

    extras = expand_extras(case, dates)
    rule = case.get("extraApplication", "with-scheduled-payment")
    date_based = method == "actual-days"

    rows = []
    bal = bal0
    xi = 0
    finished = False
    for i, dt in enumerate(dates):
        prev = amort_start if i == 0 else dates[i - 1]
        opening = bal
        accrued = F(0)
        acc_from = prev
        held = D(0)
        while xi < len(extras):
            xdate, xamt = extras[xi]
            in_period = xdate < dt if rule == "held-until-next" else xdate <= dt
            if not in_period:
                break
            xi += 1
            if not (rule == "principal-on-date" and prev < xdate < dt):
                held += xamt
                continue
            if date_based:
                accrued += F(bal) * rate_q * frac(acc_from, xdate)
                acc_from = xdate
            if xamt >= bal:
                if date_based:
                    i_to_date = round_exact(accrued, iround)
                else:
                    i_to_date = round_exact(
                        F(opening) * rate_q * frac(prev, dt) * F((xdate - prev).days, max(1, (dt - prev).days)), iround
                    )
                rows.append(["x", iso(xdate), str(bal), str(bal + i_to_date), str(i_to_date), str(bal), "0"])
                bal = D(0)
                finished = True
                break
            rows.append(["x", iso(xdate), str(bal), str(xamt), "0", str(xamt), str(bal - xamt)])
            bal -= xamt
        if finished:
            break
        if date_based:
            exact_i = accrued + F(bal) * rate_q * frac(acc_from, dt)
        else:
            exact_i = F(opening) * rate_q * frac(prev, dt)
        interest = round_exact(exact_i, iround)
        last = i == n - 1 or bal + interest <= payment
        pay = bal + interest if last else payment
        prin = pay - interest
        after = bal - prin
        extra = D(0) if last else min(held, max(after, D(0)))
        rows.append([i + 1, iso(dt), str(bal), str(pay + extra), str(interest), str(prin + extra), str(after - extra)])
        bal = after - extra
        if last or bal == 0:
            break
    return {"regularPayment": str(payment), "requiredPayment": str(required), "capitalizedInterest": str(cap), "rows": rows}



# ---------------------------------------------------------------------------------------------
# Phase 3: one general model. Payments are re-solved whenever an event changes them.
# ---------------------------------------------------------------------------------------------

def nth_date(first: date, i: int, freq: str) -> date:
    return schedule_dates(first, i + 1, freq)[i]


def timeline(case, n, n_amort, amort_start):
    """Due dates after deferments, period start dates, and the deferment before each payment."""
    freq = case.get("frequency", "monthly")
    first = date.fromisoformat(case["firstPaymentDate"])
    series = schedule_dates(first, n_amort + 12 * 61 * 6, freq) if case.get("deferrals") else schedule_dates(first, n_amort, freq)
    order = sorted(enumerate(case.get("deferrals", [])), key=lambda t: (t[1]["startDate"], t[0]))
    applied = set()
    dates, starts, defer = [], [], {}
    offset = 0
    for j in range(n_amort):
        periods, kind = 0, None
        for idx, x in order:
            if idx in applied:
                continue
            if series[j + offset] >= date.fromisoformat(x["startDate"]):
                k = max(1, round(x["months"] * PPY[freq] / 12))
                offset += k
                periods += k
                kind = kind or x.get("interest", "capitalize")
                applied.add(idx)
        prev = amort_start if j == 0 else dates[j - 1]
        dates.append(series[j + offset])
        if periods and j < n:
            to = series[j + offset - 1]
            defer[j] = (prev, to, periods, kind)
            starts.append(to)
        elif periods:
            starts.append(series[j + offset - 1])
        else:
            starts.append(prev)
    return dates, starts, defer


def step_round(x: D, step: D) -> D:
    if step <= 0:
        return x
    return (x / step).quantize(D(1), ROUND_HALF_UP) * step


def arm_changes(case, dates, n):
    arm = case.get("arm")
    if not arm:
        return []
    start = D(case["annualRatePercent"])
    floor = D(arm.get("floorPercent", arm["marginPercent"]))
    ceiling = start + D(arm.get("lifetimeCapPercent", "5"))
    idx_changes = sorted(arm.get("indexChanges", []), key=lambda c: c["date"])
    out, prev, k = [], start, 0
    while True:
        num = arm["initialFixedMonths"] + k * arm["adjustEveryMonths"]
        if num >= n:
            break
        eff = dates[num - 1]
        index = D(arm["indexPercent"])
        for c in idx_changes:
            if date.fromisoformat(c["date"]) <= eff:
                index = D(c["indexPercent"])
        full = step_round(index + D(arm["marginPercent"]), D(arm.get("roundingStepPercent", "0.125")))
        cap = D(arm.get("initialCapPercent", "2")) if k == 0 else D(arm.get("periodicCapPercent", "1"))
        lo = max(prev - cap, floor, D(0))
        hi = min(prev + cap, ceiling)
        rate = max(min(full, hi), lo)
        out.append((eff, rate))
        prev = rate
        k += 1
    return out


def run(case):
    freq = case.get("frequency", "monthly")
    ppy = PPY[freq]
    method = case.get("accrualMethod", "standard")
    dc = case.get("dayCount", "actual/365")
    iround = ROUND[case.get("interestRounding", "half-up")]
    pround = ROUND_UP if case.get("paymentRounding") == "up" else ROUND_HALF_UP
    start = date.fromisoformat(case["startDate"])
    grace = case.get("gracePeriodMonths", 0)
    principal = D(case["loanAmount"]) - D(case.get("downPayment", "0"))
    opening = principal + D(case.get("financedFees", "0"))
    balloon = D(case.get("balloonAmount", "0"))
    n = round(case["termMonths"] * ppy / 12)
    amort_months = case.get("amortizationMonths", 0)
    n_amort = round(amort_months * ppy / 12) if amort_months else n
    target = D(0) if amort_months else balloon
    date_based = method in ("actual-days", "daily-simple")
    daily = method == "daily-simple"
    start_rate = F(case["annualRatePercent"]) / 100

    def frac(a, b):
        if method == "standard":
            return F(1, ppy)
        if method == "monthly-30-360":
            return F(d30360(a, b), 360)
        return year_fraction(a, b, dc)

    amort_start = add_months(start, grace, start.day) if grace else start
    cap = D(0)
    if grace:
        g = F(grace, 12) if method == "standard" else frac(start, amort_start)
        cap = round_exact(F(opening) * start_rate * g, iround)
    bal0 = opening + cap

    dates_all, starts, defer = timeline(case, n, n_amort, amort_start)
    dates = dates_all[:n]
    if case.get("arm"):
        events = [(e, F(r) / 100) for e, r in arm_changes(case, dates_all, n)]
    else:
        events = sorted(((date.fromisoformat(c["date"]), F(c["ratePercent"]) / 100) for c in case.get("rateChanges", [])), key=lambda t: t[0])

    def rate_on(x):
        r = start_rate
        for e, v in events:
            if e <= x:
                r = v
        return r

    def accrue(balance, a, b):
        """Exact interest from a to b, split at rate changes inside the range."""
        total = F(0)
        cur = a
        for e, _ in events:
            if cur < e < b:
                total += F(balance) * rate_on(cur) * frac(cur, e)
                cur = e
        return total + F(balance) * rate_on(cur) * frac(cur, b)

    fracs = [frac(starts[j], dates_all[j]) for j in range(n_amort)]

    def solve(balance, j, rate):
        # Payment A with balance * prod(g) - A * sum(prod of later g) = target, exactly.
        g_all = [1 + rate * fracs[k] for k in range(j, n_amort)]
        prod = F(1)
        for g in g_all:
            prod *= g
        # sum over payments: product of growth after each payment
        tail = F(1)
        s = F(0)
        for g in reversed(g_all):
            s += tail
            tail *= g
        return (F(balance) * prod - F(target)) / s

    def rnd_pay(x):
        return round_exact(x, pround) if pround == ROUND_HALF_UP else (D(x.numerator) / D(x.denominator)).quantize(CENT, ROUND_UP)

    override = D(case.get("paymentOverride", "0") or "0")
    io_months = case.get("interestOnlyMonths", 0)
    io_count = min(n - 1, round(io_months * ppy / 12)) if io_months else 0
    steps = sorted(case.get("paymentSteps", []), key=lambda s_: s_["fromPayment"])
    na = case.get("negativeAmortization")
    mode = "steps" if steps else ("negam" if na else "level")
    recalc_on_rate = mode == "level" and case.get("rateChangePayment", "recalculate") == "recalculate"
    extras = expand_extras(case, dates)
    rule = case.get("extraApplication", "with-scheduled-payment")
    recasts = sorted(((date.fromisoformat(r["date"]), D(r["amount"]).quantize(CENT, ROUND_HALF_UP), D(r.get("fee", "0")).quantize(CENT, ROUND_HALF_UP)) for r in case.get("recasts", [])), key=lambda t: t[0])
    actual = {c["paymentNumber"] - 1: date.fromisoformat(c["date"]) for c in case.get("paymentDateChanges", [])}

    rows = []
    bal = bal0
    unpaid = D(0)
    xi = ri = 0
    finished = False
    recast_pending = False
    level = level_rate = required = None
    pay_now = D(0)
    prev_rate = start_rate
    last_actual = amort_start

    def row(tag, dt, begin, total, interest, prin, end, unp, fee):
        rows.append([tag, iso(dt), str(begin), str(total), str(interest), str(prin), str(end), str(unp), str(fee)])

    for j in range(n):
        dt = dates[j]
        ps = starts[j]
        ev = []
        if j in defer:
            frm, to, periods, kind = defer[j]
            r_d = rate_on(frm)
            a = last_actual if daily else frm
            if date_based:
                ex = accrue(bal, a, to)
            elif method == "standard":
                ex = F(bal) * r_d * F(periods, ppy)
            else:
                ex = F(bal) * r_d * frac(frm, to)
            capd = D(0)
            if kind == "capitalize":
                capd = round_exact(ex, iround) + unpaid
                unpaid = D(0)
            row("d", to, bal, D(0), capd, -capd, bal + capd, unpaid, D(0))
            bal = bal + capd
            last_actual = to
            ev.append("deferral-ends")
        rate = rate_on(ps)
        if rate != prev_rate:
            ev.append("rate-change")
        prev_rate = rate
        io = j < io_count
        if j == io_count and io_count:
            ev.append("interest-only-ends")
        if recast_pending:
            ev.append("recast")
        recast_pending = False

        sched = None
        if mode == "level":
            if not io:
                if level is None or any(e in ev for e in ("interest-only-ends", "deferral-ends", "recast")) or (recalc_on_rate and level_rate is not None and rate != level_rate):
                    level = rnd_pay(solve(bal + unpaid, j, rate))
                    level_rate = rate
                    if required is None:
                        required = level
                sched = override if override > level else level
        elif mode == "steps":
            if j == 0:
                pay_now = rnd_pay(solve(bal, 0, rate))
                required = pay_now
            for s_ in steps:
                if s_["fromPayment"] == j + 1:
                    pay_now = D(s_["amount"]).quantize(CENT, ROUND_HALF_UP)
            sched = pay_now
        else:
            def full():
                return rnd_pay(solve(bal, j, rate))
            if j == 0:
                required = full()
                pay_now = D(na["startPayment"]).quantize(CENT, ROUND_HALF_UP)
            elif bal > bal0 * D(na.get("balanceCapPercent", "110")) / 100:
                pay_now = full()
            elif j % na.get("recastEveryMonths", 60) == 0:
                pay_now = full()
            elif j % 12 == 0:
                cap_ = D(na.get("paymentIncreaseCapPercent", "7.5")) / 100
                raised = (pay_now * (1 + cap_)).quantize(CENT, ROUND_HALF_UP)
                lowered = (pay_now * (1 - cap_)).quantize(CENT, ROUND_HALF_UP)
                pay_now = max(lowered, min(full(), raised))
            sched = pay_now

        acc_start = last_actual if daily else ps
        pay_date = actual.get(j, dt) if daily else dt
        opening_p = bal
        accrued = F(0)
        acc_from = acc_start
        held = D(0)
        while xi < len(extras):
            xdate, xamt = extras[xi]
            in_period = xdate < dt if rule == "held-until-next" else xdate <= dt
            if not in_period:
                break
            xi += 1
            if not (rule == "principal-on-date" and ps < xdate < dt):
                held += xamt
                continue
            if date_based:
                accrued += accrue(bal, acc_from, xdate)
                acc_from = xdate
            if xamt >= bal:
                if date_based:
                    i_to_date = round_exact(accrued, iround) + unpaid
                else:
                    i_to_date = round_exact(F(opening_p) * rate * fracs[j] * F((xdate - ps).days, max(1, (dt - ps).days)), iround)
                row("x", xdate, bal, bal + i_to_date, i_to_date, bal, D(0), D(0), D(0))
                bal = D(0)
                unpaid = D(0)
                finished = True
                break
            # Daily simple interest: the extra pays carried unpaid interest before principal.
            x_int = min(unpaid, xamt) if daily else D(0)
            unpaid -= x_int
            row("x", xdate, bal, xamt, x_int, xamt - x_int, bal - (xamt - x_int), unpaid, D(0))
            bal -= xamt - x_int
        if finished:
            break
        if date_based:
            exact_i = accrued + accrue(bal, acc_from, pay_date)
        else:
            exact_i = F(opening_p) * rate * fracs[j]
        owed = round_exact(exact_i, iround) + (unpaid if daily else D(0))
        if io:
            sched = owed
        last = j == n - 1 or bal + owed <= sched
        paid = bal + owed if last else sched
        interest = owed
        if daily:
            interest = min(paid, owed)
            unpaid = owed - interest
        prin = paid - interest
        after = bal - prin
        # Daily simple interest: extra money pays interest still owed before principal.
        to_int = min(unpaid, held) if daily and not last else D(0)
        interest += to_int
        unpaid -= to_int
        extra = D(0) if last else min(held - to_int, max(after, D(0)))
        end = after - extra
        lump = fee = D(0)
        while ri < len(recasts) and recasts[ri][0] <= dt:
            lump += recasts[ri][1]
            fee += recasts[ri][2]
            ri += 1
        # Daily simple interest: a recast lump sum also pays carried interest before principal.
        lump_to_int = min(unpaid, lump) if daily and not last else D(0)
        interest += lump_to_int
        unpaid -= lump_to_int
        lump_applied = D(0) if last else min(lump - lump_to_int, max(end, D(0)))
        if lump_applied + lump_to_int > 0:
            end -= lump_applied
            if end > 0:
                recast_pending = True
        else:
            fee = D(0)
        row(j + 1, pay_date, bal, paid + to_int + extra + lump_to_int + lump_applied + fee, interest, prin + extra + lump_applied, end, unpaid, fee)
        bal = end
        if daily:
            last_actual = pay_date
        if last or bal == 0:
            break
    req = required if required is not None else D(0)
    regular = override if mode == "level" and override > req else req
    return {"regularPayment": str(regular), "requiredPayment": str(req), "capitalizedInterest": str(cap), "rows": rows}


CASES = [
    {"id": "mortgage-200k-6pct-30y", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
    {"id": "mortgage-100k-5pct-30y", "loanAmount": "100000", "annualRatePercent": "5", "termMonths": 360, "startDate": "2026-03-15", "firstPaymentDate": "2026-04-15"},
    {"id": "mortgage-450k-down-90k-6.875pct-30y", "loanAmount": "450000", "downPayment": "90000", "annualRatePercent": "6.875", "termMonths": 360, "startDate": "2026-06-01", "firstPaymentDate": "2026-07-01"},
    {"id": "zero-interest-12k-48m", "loanAmount": "12000", "annualRatePercent": "0", "termMonths": 48, "startDate": "2026-01-10", "firstPaymentDate": "2026-02-10"},
    {"id": "zero-interest-uneven-1000-7m", "loanAmount": "1000", "annualRatePercent": "0", "termMonths": 7, "startDate": "2026-01-10", "firstPaymentDate": "2026-02-10"},
    {"id": "high-interest-29.99pct-36m", "loanAmount": "5000", "annualRatePercent": "29.99", "termMonths": 36, "startDate": "2026-01-05", "firstPaymentDate": "2026-02-05"},
    {"id": "short-term-6m", "loanAmount": "2500", "annualRatePercent": "11.5", "termMonths": 6, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
    {"id": "auto-35k-7.25pct-72m-financed-fees", "loanAmount": "35000", "downPayment": "5000", "financedFees": "695", "annualRatePercent": "7.25", "termMonths": 72, "startDate": "2026-02-14", "firstPaymentDate": "2026-03-14"},
    {"id": "balloon-commercial-500k-7pct-84m-bal-400k", "loanAmount": "500000", "annualRatePercent": "7", "termMonths": 84, "balloonAmount": "400000", "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
    {"id": "biweekly-300k-6.5pct-30y", "loanAmount": "300000", "annualRatePercent": "6.5", "termMonths": 360, "frequency": "biweekly", "startDate": "2026-01-02", "firstPaymentDate": "2026-01-16"},
    {"id": "weekly-20k-9pct-5y", "loanAmount": "20000", "annualRatePercent": "9", "termMonths": 60, "frequency": "weekly", "startDate": "2026-01-05", "firstPaymentDate": "2026-01-12"},
    {"id": "semimonthly-15k-8pct-3y", "loanAmount": "15000", "annualRatePercent": "8", "termMonths": 36, "frequency": "semimonthly", "startDate": "2026-01-20", "firstPaymentDate": "2026-02-01"},
    {"id": "quarterly-80k-6pct-10y", "loanAmount": "80000", "annualRatePercent": "6", "termMonths": 120, "frequency": "quarterly", "startDate": "2026-01-01", "firstPaymentDate": "2026-04-01"},
    {"id": "annual-40k-5pct-10y", "loanAmount": "40000", "annualRatePercent": "5", "termMonths": 120, "frequency": "annual", "startDate": "2026-01-01", "firstPaymentDate": "2027-01-01"},
    {"id": "monthly-30-360-long-first-period", "loanAmount": "25000", "annualRatePercent": "7.5", "termMonths": 60, "accrualMethod": "monthly-30-360", "startDate": "2026-01-10", "firstPaymentDate": "2026-03-01"},
    {"id": "actual-365-irregular-first", "loanAmount": "30000", "annualRatePercent": "8.25", "termMonths": 60, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-17", "firstPaymentDate": "2026-03-01"},
    {"id": "actual-360-short-first", "loanAmount": "18000", "annualRatePercent": "6.9", "termMonths": 48, "accrualMethod": "actual-days", "dayCount": "actual/360", "startDate": "2026-01-25", "firstPaymentDate": "2026-02-10"},
    {"id": "actual-actual-leap-year", "loanAmount": "60000", "annualRatePercent": "5.75", "termMonths": 84, "accrualMethod": "actual-days", "dayCount": "actual/actual", "startDate": "2027-11-30", "firstPaymentDate": "2027-12-31"},
    {"id": "actual-days-30-360-dc", "loanAmount": "9000", "annualRatePercent": "13", "termMonths": 24, "accrualMethod": "actual-days", "dayCount": "30/360", "startDate": "2026-01-31", "firstPaymentDate": "2026-02-28"},
    {"id": "monthly-30-360-due-31st", "loanAmount": "300000", "annualRatePercent": "6", "termMonths": 360, "accrualMethod": "monthly-30-360", "startDate": "2025-12-31", "firstPaymentDate": "2026-01-31"},
    {"id": "monthly-30-360-due-29th-leap", "loanAmount": "50000", "annualRatePercent": "7", "termMonths": 60, "accrualMethod": "monthly-30-360", "startDate": "2027-12-29", "firstPaymentDate": "2028-01-29"},
    {"id": "student-grace-6m", "loanAmount": "27000", "annualRatePercent": "6.53", "termMonths": 120, "gracePeriodMonths": 6, "startDate": "2026-06-01", "firstPaymentDate": "2027-01-01"},
    {"id": "grace-actual-days", "loanAmount": "15000", "annualRatePercent": "9.5", "termMonths": 60, "gracePeriodMonths": 3, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-15", "firstPaymentDate": "2026-05-15"},
    {"id": "payment-round-up", "loanAmount": "1000", "annualRatePercent": "0", "termMonths": 3, "paymentRounding": "up", "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
    {"id": "half-even-interest", "loanAmount": "123456.78", "annualRatePercent": "4.125", "termMonths": 180, "interestRounding": "half-even", "startDate": "2026-01-31", "firstPaymentDate": "2026-02-28"},
    {"id": "end-of-month-schedule", "loanAmount": "40000", "annualRatePercent": "5", "termMonths": 24, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-01", "firstPaymentDate": "2026-01-31"},
    {"id": "tiny-loan-1-payment", "loanAmount": "500", "annualRatePercent": "12", "termMonths": 1, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
    {"id": "extra-100-monthly-with-payment", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "recurringExtras": [{"amount": "100", "frequency": "per-payment", "startDate": "2026-02-01"}]},
    {"id": "extra-100-monthly-held", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "extraApplication": "held-until-next", "recurringExtras": [{"amount": "100", "frequency": "per-payment", "startDate": "2026-02-01"}]},
    {"id": "lump-5000-month-24", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "oneTimeExtras": [{"date": "2028-01-01", "amount": "5000"}]},
    {"id": "multiple-lumps-and-annual", "loanAmount": "150000", "annualRatePercent": "5.5", "termMonths": 180, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "oneTimeExtras": [{"date": "2026-06-15", "amount": "2500"}, {"date": "2027-12-20", "amount": "10000"}], "recurringExtras": [{"amount": "1200", "frequency": "annual", "startDate": "2026-12-01"}]},
    {"id": "on-date-standard", "loanAmount": "100000", "annualRatePercent": "7", "termMonths": 120, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "extraApplication": "principal-on-date", "oneTimeExtras": [{"date": "2026-04-17", "amount": "8000"}, {"date": "2027-03-01", "amount": "3000"}]},
    {"id": "on-date-actual-days", "loanAmount": "30000", "annualRatePercent": "8.5", "termMonths": 60, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-10", "firstPaymentDate": "2026-02-10", "extraApplication": "principal-on-date", "recurringExtras": [{"amount": "75", "frequency": "biweekly", "startDate": "2026-01-23"}]},
    {"id": "on-date-payoff-between-dates", "loanAmount": "20000", "annualRatePercent": "9", "termMonths": 48, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "extraApplication": "principal-on-date", "oneTimeExtras": [{"date": "2027-05-19", "amount": "50000"}]},
    {"id": "on-date-payoff-standard", "loanAmount": "20000", "annualRatePercent": "9", "termMonths": 48, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "extraApplication": "principal-on-date", "oneTimeExtras": [{"date": "2027-05-19", "amount": "50000"}]},
    {"id": "increasing-by-amount", "loanAmount": "250000", "annualRatePercent": "6.75", "termMonths": 360, "startDate": "2026-03-01", "firstPaymentDate": "2026-04-01", "recurringExtras": [{"amount": "50", "frequency": "monthly", "startDate": "2026-04-01", "increaseKind": "amount", "increaseValue": "25"}]},
    {"id": "increasing-by-percent-weekly", "loanAmount": "40000", "annualRatePercent": "7.9", "termMonths": 72, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "recurringExtras": [{"amount": "20", "frequency": "weekly", "startDate": "2026-01-05", "endDate": "2029-12-31", "increaseKind": "percent", "increaseValue": "3"}]},
    {"id": "twice-monthly-extra", "loanAmount": "300000", "annualRatePercent": "6.25", "termMonths": 360, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "recurringExtras": [{"amount": "60", "frequency": "semimonthly", "startDate": "2026-01-15"}]},
    {"id": "accelerated-biweekly", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "frequency": "biweekly", "paymentOverride": "599.55", "startDate": "2026-01-02", "firstPaymentDate": "2026-01-16"},
    {"id": "accelerated-weekly-actual", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "frequency": "weekly", "accrualMethod": "actual-days", "paymentOverride": "299.78", "startDate": "2026-01-02", "firstPaymentDate": "2026-01-09"},
    {"id": "huge-extra-capped", "loanAmount": "10000", "annualRatePercent": "5", "termMonths": 36, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01", "oneTimeExtras": [{"date": "2026-03-01", "amount": "999999"}]},
    {"id": "jumbo-40y", "loanAmount": "2500000", "annualRatePercent": "7.125", "termMonths": 480, "startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"},
]

PHASE3 = {"startDate": "2026-01-01", "firstPaymentDate": "2026-02-01"}
CASES += [dict(PHASE3, **c) for c in [
    {"id": "p3-variable-recalc", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "rateChanges": [{"date": "2028-01-01", "ratePercent": "7.5"}, {"date": "2031-01-01", "ratePercent": "5.25"}]},
    {"id": "p3-variable-keep-payment-up", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "rateChangePayment": "keep", "rateChanges": [{"date": "2028-01-01", "ratePercent": "7"}]},
    {"id": "p3-variable-keep-payment-down", "loanAmount": "200000", "annualRatePercent": "6", "termMonths": 360, "rateChangePayment": "keep", "rateChanges": [{"date": "2028-01-01", "ratePercent": "4.5"}]},
    {"id": "p3-variable-mid-period-actual", "loanAmount": "50000", "annualRatePercent": "8", "termMonths": 60, "accrualMethod": "actual-days", "rateChanges": [{"date": "2027-03-17", "ratePercent": "9.25"}, {"date": "2028-08-09", "ratePercent": "6.1"}]},
    {"id": "p3-variable-30-360-quarterly", "loanAmount": "120000", "annualRatePercent": "6.5", "termMonths": 120, "frequency": "quarterly", "accrualMethod": "monthly-30-360", "firstPaymentDate": "2026-04-01", "rateChanges": [{"date": "2028-02-15", "ratePercent": "7.75"}]},
    {"id": "p3-rate-to-zero", "loanAmount": "10000", "annualRatePercent": "5", "termMonths": 24, "rateChanges": [{"date": "2026-07-01", "ratePercent": "0"}]},
    {"id": "p3-arm-5-1", "loanAmount": "400000", "annualRatePercent": "5.5", "termMonths": 360, "arm": {"initialFixedMonths": 60, "adjustEveryMonths": 12, "indexPercent": "4.1", "marginPercent": "2.75", "initialCapPercent": "2", "periodicCapPercent": "1", "lifetimeCapPercent": "5", "indexChanges": [{"date": "2033-01-01", "indexPercent": "6.4"}, {"date": "2036-06-01", "indexPercent": "1.2"}]}},
    {"id": "p3-arm-7-6-floor", "loanAmount": "350000", "annualRatePercent": "6.25", "termMonths": 360, "arm": {"initialFixedMonths": 84, "adjustEveryMonths": 6, "indexPercent": "0.4", "marginPercent": "3", "initialCapPercent": "5", "periodicCapPercent": "1", "lifetimeCapPercent": "5", "floorPercent": "3.5", "roundingStepPercent": "0.125"}},
    {"id": "p3-arm-no-rounding", "loanAmount": "250000", "annualRatePercent": "4.875", "termMonths": 360, "arm": {"initialFixedMonths": 36, "adjustEveryMonths": 12, "indexPercent": "3.337", "marginPercent": "2.25", "initialCapPercent": "2", "periodicCapPercent": "2", "lifetimeCapPercent": "6", "roundingStepPercent": "0"}},
    {"id": "p3-interest-only-10y", "loanAmount": "500000", "annualRatePercent": "6.5", "termMonths": 360, "interestOnlyMonths": 120},
    {"id": "p3-interest-only-actual-days", "loanAmount": "80000", "annualRatePercent": "7.2", "termMonths": 120, "interestOnlyMonths": 24, "accrualMethod": "actual-days", "dayCount": "actual/365", "startDate": "2026-01-15", "firstPaymentDate": "2026-03-01"},
    {"id": "p3-balloon-30-due-7", "loanAmount": "600000", "annualRatePercent": "7", "termMonths": 84, "amortizationMonths": 360},
    {"id": "p3-balloon-io-commercial", "loanAmount": "1500000", "annualRatePercent": "7.4", "termMonths": 60, "amortizationMonths": 300, "interestOnlyMonths": 24},
    {"id": "p3-deferral-capitalize", "loanAmount": "30000", "annualRatePercent": "5.5", "termMonths": 120, "deferrals": [{"startDate": "2028-03-01", "months": 6}]},
    {"id": "p3-deferral-waive-actual", "loanAmount": "30000", "annualRatePercent": "5.5", "termMonths": 120, "accrualMethod": "actual-days", "deferrals": [{"startDate": "2028-03-01", "months": 6, "interest": "waive"}, {"startDate": "2030-11-20", "months": 3}]},
    {"id": "p3-deferral-weekly", "loanAmount": "12000", "annualRatePercent": "9", "termMonths": 36, "frequency": "weekly", "firstPaymentDate": "2026-01-08", "deferrals": [{"startDate": "2026-09-01", "months": 2}]},
    {"id": "p3-grace-and-deferral-30-360", "loanAmount": "27000", "annualRatePercent": "6.8", "termMonths": 120, "gracePeriodMonths": 6, "accrualMethod": "monthly-30-360", "firstPaymentDate": "2026-08-01", "deferrals": [{"startDate": "2029-01-15", "months": 12}]},
    {"id": "p3-negam-balance-cap", "loanAmount": "300000", "annualRatePercent": "7", "termMonths": 360, "negativeAmortization": {"startPayment": "1000", "paymentIncreaseCapPercent": "7.5", "balanceCapPercent": "110", "recastEveryMonths": 60}},
    {"id": "p3-negam-recast-60", "loanAmount": "200000", "annualRatePercent": "4", "termMonths": 360, "negativeAmortization": {"startPayment": "600", "paymentIncreaseCapPercent": "7.5", "balanceCapPercent": "125", "recastEveryMonths": 60}},
    {"id": "p3-negam-with-rate-changes", "loanAmount": "250000", "annualRatePercent": "3", "termMonths": 360, "negativeAmortization": {"startPayment": "900", "balanceCapPercent": "115"}, "rateChanges": [{"date": "2027-01-01", "ratePercent": "5.5"}, {"date": "2029-01-01", "ratePercent": "6.75"}]},
    {"id": "p3-negam-rate-drop-payment-floor", "loanAmount": "300000", "annualRatePercent": "7", "termMonths": 360, "negativeAmortization": {"startPayment": "1900", "balanceCapPercent": "125"}, "rateChanges": [{"date": "2027-06-01", "ratePercent": "2"}]},
    {"id": "p3-graduated-steps", "loanAmount": "250000", "annualRatePercent": "6.5", "termMonths": 360, "paymentSteps": [{"fromPayment": 1, "amount": "1200"}, {"fromPayment": 13, "amount": "1300"}, {"fromPayment": 25, "amount": "1400"}, {"fromPayment": 37, "amount": "1500"}, {"fromPayment": 49, "amount": "1650"}]},
    {"id": "p3-steps-short-balloon", "loanAmount": "20000", "annualRatePercent": "8", "termMonths": 36, "paymentSteps": [{"fromPayment": 1, "amount": "400"}]},
    {"id": "p3-recast-lump", "loanAmount": "300000", "annualRatePercent": "6", "termMonths": 360, "recasts": [{"date": "2031-01-01", "amount": "50000", "fee": "250"}]},
    {"id": "p3-two-recasts-extras", "loanAmount": "300000", "annualRatePercent": "6", "termMonths": 360, "recasts": [{"date": "2028-05-10", "amount": "20000"}, {"date": "2033-01-01", "amount": "30000", "fee": "500"}], "recurringExtras": [{"amount": "100", "frequency": "per-payment", "startDate": "2026-02-01"}]},
    {"id": "p3-daily-simple-on-time", "loanAmount": "25000", "annualRatePercent": "7.9", "termMonths": 60, "accrualMethod": "daily-simple"},
    {"id": "p3-daily-simple-late-early", "loanAmount": "25000", "annualRatePercent": "7.9", "termMonths": 60, "accrualMethod": "daily-simple", "paymentDateChanges": [{"paymentNumber": 3, "date": "2026-04-20"}, {"paymentNumber": 4, "date": "2026-04-28"}, {"paymentNumber": 10, "date": "2026-11-11"}, {"paymentNumber": 60, "date": "2031-01-10"}]},
    {"id": "p3-daily-simple-unpaid", "loanAmount": "25000", "annualRatePercent": "7.9", "termMonths": 60, "accrualMethod": "daily-simple", "paymentSteps": [{"fromPayment": 1, "amount": "50"}, {"fromPayment": 7, "amount": "650"}]},
    {"id": "p3-daily-simple-extra-pays-unpaid", "loanAmount": "25000", "annualRatePercent": "7.9", "termMonths": 60, "accrualMethod": "daily-simple", "paymentSteps": [{"fromPayment": 1, "amount": "50"}, {"fromPayment": 7, "amount": "650"}], "recurringExtras": [{"amount": "120", "frequency": "per-payment", "startDate": "2026-05-01"}]},
    {"id": "p3-daily-simple-recast-pays-unpaid", "loanAmount": "1000", "annualRatePercent": "0", "termMonths": 186, "accrualMethod": "daily-simple", "startDate": "2020-01-01", "firstPaymentDate": "2020-02-04", "rateChanges": [{"date": "2020-02-05", "ratePercent": "6.42"}], "rateChangePayment": "keep", "recasts": [{"date": "2020-02-04", "amount": "450"}, {"date": "2029-01-04", "amount": "550"}]},
    {"id": "p3-daily-simple-on-date-extra-pays-unpaid", "loanAmount": "25000", "annualRatePercent": "7.9", "termMonths": 60, "accrualMethod": "daily-simple", "extraApplication": "principal-on-date", "paymentSteps": [{"fromPayment": 1, "amount": "50"}, {"fromPayment": 7, "amount": "650"}], "oneTimeExtras": [{"date": "2026-04-15", "amount": "100"}, {"date": "2026-06-10", "amount": "2000"}]},
    {"id": "p3-daily-simple-360-deferral", "loanAmount": "40000", "annualRatePercent": "6.25", "termMonths": 84, "accrualMethod": "daily-simple", "dayCount": "actual/360", "deferrals": [{"startDate": "2027-06-01", "months": 4}]},
    {"id": "p3-daily-simple-io", "loanAmount": "150000", "annualRatePercent": "8.5", "termMonths": 120, "accrualMethod": "daily-simple", "dayCount": "actual/actual", "interestOnlyMonths": 12},
    {"id": "p3-rate-change-and-on-date-extras", "loanAmount": "90000", "annualRatePercent": "6", "termMonths": 120, "accrualMethod": "actual-days", "extraApplication": "principal-on-date", "rateChanges": [{"date": "2027-05-20", "ratePercent": "7.1"}], "oneTimeExtras": [{"date": "2027-05-10", "amount": "5000"}, {"date": "2027-05-25", "amount": "3000"}]},
    {"id": "p3-io-arm-10-1", "loanAmount": "800000", "annualRatePercent": "6", "termMonths": 360, "interestOnlyMonths": 120, "arm": {"initialFixedMonths": 120, "adjustEveryMonths": 12, "indexPercent": "4.5", "marginPercent": "2.75"}},
]]

if __name__ == "__main__":
    print(json.dumps([{"input": c, "expected": run(c)} for c in CASES], indent=1))
