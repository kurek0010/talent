// Czysta matematyka kalkulatorów. Kwoty: BigInt groszy; kotwice: 1/1000 pkt
// indeksu (PLN/TLN = kotwica / 100000). Ułamki TLN: { n, d } z d > 0.
// Odczyty opisują miesiąc odniesienia, nie datę faktycznej publikacji.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TalentCalc = api;
})(globalThis, function () {
  'use strict';

  const DAY_MS = 86400000;
  const MAX_INSTALLMENTS = 1200;

  function parseAmount(value) {
    const parts = String(value).trim().match(/^(\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.](\d{1,2}))?$/);
    if (!parts) throw new Error('Wpisz kwotę w PLN, np. 10 000,00.');
    const amount = BigInt(parts[1].replace(/\D/g, '')) * 100n + BigInt((parts[2] || '').padEnd(2, '0'));
    requireAmount(amount);
    return amount;
  }

  function requireAmount(amount, allowZero = false) {
    if (typeof amount !== 'bigint' || amount < 0n || (!allowZero && amount === 0n)) {
      throw new Error(allowZero ? 'Kwota nie może być ujemna.' : 'Kwota musi być większa od zera.');
    }
  }

  function parseRate(value) {
    const parts = String(value).trim().match(/^(\d+)(?:[,.](\d{1,2}))?$/);
    if (!parts) throw new Error('Wpisz nominalne oprocentowanie roczne w procentach, np. 10 lub 7,25.');
    return BigInt(parts[1]) * 100n + BigInt((parts[2] || '').padEnd(2, '0'));
  }

  function monthIndex(month) {
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000-')) {
      throw new Error('Wybierz prawidłowy rok i miesiąc.');
    }
    const [year, part] = month.split('-').map(Number);
    return year * 12 + part - 1;
  }

  function monthFromIndex(index) {
    if (!Number.isSafeInteger(index) || index < 12 || index >= 120000) {
      throw new Error('Miesiąc poza obsługiwanym zakresem.');
    }
    return String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(index % 12 + 1).padStart(2, '0');
  }

  function addMonths(month, count) {
    if (!Number.isSafeInteger(count)) throw new Error('Nieprawidłowa liczba miesięcy.');
    return monthFromIndex(monthIndex(month) + count);
  }

  function monthDistance(start, end) {
    const count = monthIndex(end) - monthIndex(start);
    if (count < 0) throw new Error('Miesiąc rozliczenia nie może poprzedzać miesiąca początkowego.');
    return count;
  }

  function todayWarsaw(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date);
    const iso = ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
    return { date: iso, month: iso.slice(0, 7) };
  }

  function cutoffMonth(asOf) {
    const month = asOf === undefined ? todayWarsaw().month : asOf;
    monthIndex(month);
    return month;
  }

  function validPair(pair) {
    return Array.isArray(pair) && Number.isSafeInteger(pair[0]) && pair[0] > 0 &&
      Number.isSafeInteger(pair[1]) && pair[1] > 0;
  }

  // Od I 2027 odróżniamy miesiąc obserwacji od miesiąca obowiązywania.
  // W zamrożonym rejestrze nie ma jeszcze przyszłych miesięcy; informacje
  // o zapowiedzi wynikają osobno z jawnej historii faktycznych publikacji.
  const EFFECTIVE_BOOK = Symbol('talent-effective-book');

  function validISODate(date) {
    if (typeof date !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date) || date.startsWith('0000-')) return false;
    const parsed = new Date(date + 'T00:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  }

  function publication(value) {
    if (!value || !validPair([value.price, value.anchor]) || !validISODate(value.publishedOn)) {
      throw new Error('Nieprawidłowy wpis rejestru publikacji TLN.');
    }
    monthIndex(value.observationMonth);
    return Object.freeze({
      anchor: value.anchor, price: value.price, observationMonth: value.observationMonth, publishedOn: value.publishedOn,
    });
  }

  // Adapter zwraca dotychczasową mapę kluczy YYYY-MM, lecz obcina
  // odczyty badawcze od granicy nowej reguły. Obiekty wejściowe nie
  // są modyfikowane. Wszystkie kalkulatory korzystają z jednego resolvera.
  function withEffectiveRates(historicRates, effectiveData) {
    if (!effectiveData || !Array.isArray(effectiveData.publications) || !effectiveData.values ||
        typeof effectiveData.values !== 'object' || Array.isArray(effectiveData.values)) {
      throw new Error('Brak prawidłowego rejestru wartości obowiązujących TLN.');
    }
    const firstMonth = effectiveData.firstMonth;
    monthIndex(firstMonth);
    const publications = effectiveData.publications.map(publication).sort((a, b) =>
      a.publishedOn.localeCompare(b.publishedOn) || a.observationMonth.localeCompare(b.observationMonth));
    // Dwa różne odczyty z identycznym znacznikiem publikacji nie mają
    // deterministycznego tie-breaku i powinny zostać wyjaśnione u źródła.
    for (let i = 1; i < publications.length; i++) {
      const prev = publications[i - 1], next = publications[i];
      if (prev.publishedOn === next.publishedOn && prev.observationMonth === next.observationMonth &&
          (prev.anchor !== next.anchor || prev.price !== next.price)) {
        throw new Error('Sprzeczne publikacje dla tego samego odczytu TLN.');
      }
    }
    const values = Object.create(null);
    for (const [month, entry] of Object.entries(effectiveData.values)) {
      monthIndex(month);
      const frozen = publication(entry);
      if (month < firstMonth || frozen.publishedOn >= month + '-01') {
        throw new Error('Nieprawidłowa data zamrożonej wartości TLN.');
      }
      values[month] = frozen;
    }
    const book = Object.fromEntries(Object.entries(historicRates)
      .filter(([month, pair]) => month < firstMonth && validPair(pair))
      .map(([month, pair]) => [month, Object.freeze([pair[0], pair[1]])]));
    Object.defineProperty(book, EFFECTIVE_BOOK, {
      value: Object.freeze({ firstMonth, publications: Object.freeze(publications), values: Object.freeze(values) }),
    });
    return Object.freeze(book);
  }

  function effectivePublication(book, month, { frozen = true, asOfDate } = {}) {
    const boundary = month + '-01';
    if (frozen && book.values[month]) return book.values[month];
    // Najnowsza faktyczna publikacja SPRZED początku miesiąca. Przy
    // tym samym dniu publikacji wygrywa nowszy miesiąc obserwacji.
    for (let i = book.publications.length - 1; i >= 0; i--) {
      const item = book.publications[i];
      if (item.publishedOn < boundary && (asOfDate === undefined || item.publishedOn <= asOfDate)) return item;
    }
    return null;
  }

  function emptyQuote(month, book) {
    const empty = { requestedMonth: month, month: null, anchor: null, price: null };
    return book ? { ...empty, basis: month < book.firstMonth ? 'historical' : 'effective',
      observationMonth: null, publishedOn: null } : empty;
  }

  function effectiveQuote(month, item, status, book) {
    return item
      ? { requestedMonth: month, month, ...item, basis: 'effective', status }
      : { ...emptyQuote(month, book), status: 'missing' };
  }

  function historicalQuote(quote, book) {
    if (!book) return quote;
    const published = book.publications.find(item => item.observationMonth === quote.month &&
      item.anchor === quote.anchor && item.price === quote.price);
    return { ...quote, basis: 'historical', observationMonth: quote.month, publishedOn: published?.publishedOn ?? null };
  }

  function latestMonth(rates, through) {
    const book = rates[EFFECTIVE_BOOK];
    const cutoff = book && through === undefined ? todayWarsaw().month : through;
    if (cutoff !== undefined) monthIndex(cutoff);
    if (book && cutoff >= book.firstMonth && effectivePublication(book, cutoff)) return cutoff;
    const historic = Object.keys(rates).filter(month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
      !month.startsWith('0000-') && (cutoff === undefined || month <= cutoff) && validPair(rates[month]));
    const frozen = book ? Object.keys(book.values).filter(month => month <= cutoff) : [];
    return [...historic, ...frozen].sort().at(-1) || null;
  }

  // Historyczna symulacja nie staje się ostatecznym rozliczeniem tylko
  // dlatego, że znamy dzisiaj odczyt. Po zmianie reguły każdy miesiąc
  // ma znany od początku kurs; jeśli nie ma żadnej publikacji uprawnionej
  // do użycia, nie wstawiamy starszej surowej kotwicy jako zastępczej.
  function reading(rates, month, { asOf, preview = false } = {}) {
    monthIndex(month);
    const cutoff = cutoffMonth(asOf);
    const book = rates[EFFECTIVE_BOOK];
    const empty = emptyQuote(month, book);
    if (month > cutoff) return { ...empty, status: 'future' };
    if (book && month >= book.firstMonth) {
      return effectiveQuote(month, effectivePublication(book, month), 'known', book);
    }
    if (validPair(rates[month])) {
      return historicalQuote({ requestedMonth: month, month, price: rates[month][0], anchor: rates[month][1], status: 'known' }, book);
    }
    const previous = preview ? latestMonth(rates, month) : null;
    return previous
      ? historicalQuote({ requestedMonth: month, month: previous, price: rates[previous][0],
        anchor: rates[previous][1], status: 'preview' }, book)
      : { ...empty, status: 'missing' };
  }

  // Zapowiedziany następny miesiąc można wyświetlić jeszcze przed jego
  // początkiem, ale nigdy zaksięgować w reading/ledger/invoice. Do dnia
  // dzisiejszego włącznie; kolejna publikacja przed granicą zmieni zapowiedź.
  function announcedRate(rates, month, { asOfDate = todayWarsaw().date } = {}) {
    monthIndex(month);
    if (!validISODate(asOfDate)) throw new Error('Nieprawidłowa data zapowiedzi TLN.');
    const asOf = asOfDate.slice(0, 7);
    if (month <= asOf) return reading(rates, month, { asOf });
    const book = rates[EFFECTIVE_BOOK];
    if (!book || month < book.firstMonth || month !== addMonths(asOf, 1)) {
      return { ...emptyQuote(month, book), status: 'future' };
    }
    return effectiveQuote(month, effectivePublication(book, month, { frozen: false, asOfDate }), 'announced', book);
  }

  function roundRatio(n, d) {
    if (d <= 0n) throw new Error('Nieprawidłowy mianownik.');
    if (n < 0n) return -roundRatio(-n, d);
    return (2n * n + d) / (2n * d);
  }

  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) [a, b] = [b, a % b];
    return a;
  }

  function ratio(n, d = 1n) {
    if (!d) throw new Error('Dzielenie przez zero.');
    if (d < 0n) [n, d] = [-n, -d];
    const factor = gcd(n, d);
    return { n: n / factor, d: d / factor };
  }

  const subtract = (a, b) => ratio(a.n * b.d - b.n * a.d, a.d * b.d);
  const tlnFor = (cents, anchor) => ratio(cents * 1000n, BigInt(anchor));
  const centsFor = (tln, anchor) => roundRatio(tln.n * BigInt(anchor), tln.d * 1000n);
  const settlementCents = (tln, anchor) => {
    const cents = centsFor(tln, anchor);
    return cents === 0n && tln.n > 0n ? 1n : cents;
  };

  function formatTLN(value, precision = 2) {
    if (value == null) return '—';
    if (!Number.isInteger(precision) || precision < 0 || precision > 12) throw new Error('Nieprawidłowa precyzja.');
    const scale = 10n ** BigInt(precision);
    const rounded = roundRatio(value.n * scale, value.d);
    const negative = rounded < 0n;
    const abs = negative ? -rounded : rounded;
    const intPart = (abs / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return (negative ? '−' : '') + intPart + (precision ? ',' + (abs % scale).toString().padStart(precision, '0') : '');
  }

  function indexedAmount(amount, from, to) {
    return roundRatio(amount * BigInt(to), BigInt(from));
  }

  function calculateInvoice(rates, amount, start, end, { asOf, preview = false } = {}) {
    requireAmount(amount);
    monthDistance(start, end);
    const from = reading(rates, start, { asOf, preview });
    const to = reading(rates, end, { asOf, preview });
    const status = from.status === 'future' || to.status === 'future' ? 'future'
      : !from.anchor || !to.anchor ? 'missing'
      : from.status === 'preview' || to.status === 'preview' ? 'preview' : 'known';
    return {
      nominal: amount,
      cpi: from.price && to.price ? indexedAmount(amount, from.price, to.price) : null,
      talent: from.anchor && to.anchor ? indexedAmount(amount, from.anchor, to.anchor) : null,
      from, to, startMonth: start, endMonth: end, status,
    };
  }

  // Konwencja benchmarku obligacji: ACT/365 pomiędzy OSTATNIMI dniami
  // wybranych miesięcy; nie dotyczy kotwicy TLN ani CPI.
  function monthEndMillis(month) {
    const index = monthIndex(month);
    const date = new Date(0);
    date.setUTCFullYear(Math.floor(index / 12), index % 12 + 1, 0);
    return date.getTime();
  }

  function bondValue(market, amount, start, end) {
    requireAmount(amount);
    monthDistance(start, end);
    let cursor = monthEndMillis(start);
    const finish = monthEndMillis(end);
    const days = (finish - cursor) / DAY_MS;
    let weightedRate = 0n;
    while (cursor < finish) {
      const current = new Date(cursor);
      const month = String(current.getUTCFullYear()).padStart(4, '0') + '-' +
        String(current.getUTCMonth() + 1).padStart(2, '0');
      if (!Number.isSafeInteger(market[month])) return { missing: month };
      current.setUTCDate(1);
      current.setUTCMonth(current.getUTCMonth() + 1);
      const next = Math.min(finish, current.getTime());
      weightedRate += (BigInt(market[month]) + 100n) * BigInt((next - cursor) / DAY_MS);
      cursor = next;
    }
    const interest = roundRatio(amount * weightedRate, 365n * 10000n);
    return { days, interest, total: amount + interest, annualRate: days ? Number(weightedRate) / days / 100 : null };
  }

  function scheduleMonths(start, end, count) {
    const months = monthDistance(start, end);
    if (!Number.isSafeInteger(count) || count < 1 || count > months || count > MAX_INSTALLMENTS) {
      throw new Error('Liczba rat musi wynosić od 1 do liczby miesięcy spłaty (maks. ' + MAX_INSTALLMENTS + ').');
    }
    return Array.from({ length: count }, (_, i) => addMonths(start, Math.ceil((i + 1) * months / count)));
  }

  // Równa nominalna rata przy oprocentowaniu okresowym q * odstęp_miesięcy/12.
  // q podany w bps (10% = 1000). Odsetki od salda; ostatnia rata wyrównuje grosze.
  function fixedLoanSchedule(amount, annualRate, start, months) {
    requireAmount(amount);
    if (typeof annualRate !== 'bigint' || annualRate < 0n) throw new Error('Nieprawidłowe oprocentowanie.');
    if (!Array.isArray(months) || months.length < 1 || months.length > MAX_INSTALLMENTS) throw new Error('Brak harmonogramu rat.');
    let last = start;
    const gaps = months.map(month => {
      const delta = monthDistance(last, month);
      if (!delta) throw new Error('Terminy rat muszą być ściśle rosnące.');
      last = month;
      return BigInt(delta);
    });

    const denominator = 120000n;
    let growth = 1n;
    let weight = 0n;
    let scale = 1n;
    for (const gap of gaps) {
      const factor = denominator + annualRate * gap;
      growth *= factor;
      scale *= denominator;
      weight = weight * factor + scale;
    }
    const equalPayment = roundRatio(amount * growth, weight);
    let balance = amount;
    return months.map((month, i) => {
      const interest = roundRatio(balance * annualRate * gaps[i], denominator);
      const due = balance + interest;
      const installment = i === months.length - 1 || equalPayment > due ? due : equalPayment;
      balance = due - installment;
      return { month, interest, installment, balance };
    });
  }

  // Rozwiąż P=Σ p_i/(1+r)^(d_i/12) w skali log(1+r).
  // Nie konwertujemy olbrzymich wartości BigInt na Number przed logarytmem.
  function logBigInt(value) {
    const s = value.toString();
    const prefix = s.slice(0, 15);
    return Math.log(Number(prefix)) + (s.length - prefix.length) * Math.LN10;
  }

  function effectiveAnnualRate(amount, start, flows) {
    requireAmount(amount);
    monthIndex(start);
    if (!Array.isArray(flows) || !flows.length) return null;
    const positive = [];
    let sum = 0n;
    const logPrincipal = logBigInt(amount);
    for (const row of flows) {
      const delta = monthDistance(start, row.month);
      if (!delta || typeof row.installment !== 'bigint' || row.installment < 0n) return null;
      sum += row.installment;
      if (row.installment) positive.push({ fraction: logBigInt(row.installment) - logPrincipal, t: delta / 12 });
    }
    if (!positive.length) return null;
    if (sum === amount) return 0;
    const present = x => {
      const terms = positive.map(row => row.fraction - x * row.t);
      const max = Math.max(...terms);
      return max + Math.log(terms.reduce((total, term) => total + Math.exp(term - max), 0));
    };
    let lo = -1;
    let hi = 1;
    while (present(lo) < 0 && lo > -2048) lo *= 2;
    while (present(hi) > 0 && hi < 2048) hi *= 2;
    if (present(lo) < 0 || present(hi) > 0) return null;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (present(mid) > 0) lo = mid;
      else hi = mid;
    }
    const rate = Math.expm1((lo + hi) / 2);
    return Number.isFinite(rate) && rate > -1 ? rate : null;
  }

  function applyPayment(balance, amount, anchor) {
    requireAmount(amount, true);
    const beforePLN = centsFor(balance, anchor);
    const fullRepaymentPLN = settlementCents(balance, anchor);
    const paymentTLN = tlnFor(amount, anchor);
    let appliedTLN = paymentTLN;
    let afterTLN = subtract(balance, paymentTLN);
    let overpaidPLN = 0n;
    // Jeśli groszowa kwota pełnej spłaty pokryta, wyrównaj resztę
    // mniejszą niż pół grosza; nie utrzymujemy fantomowego długu ułamka grosza.
    if (amount > 0n && amount >= fullRepaymentPLN) {
      overpaidPLN = amount - fullRepaymentPLN;
      appliedTLN = balance;
      afterTLN = ratio(0n);
    }
    return {
      beforePLN, fullRepaymentPLN, paymentTLN, appliedTLN, afterTLN,
      afterPLN: centsFor(afterTLN, anchor), overpaidPLN,
    };
  }

  function archivalLoan(rates, amount, start, end, count, annualRate, { asOf } = {}) {
    requireAmount(amount);
    const months = scheduleMonths(start, end, count);
    const opening = reading(rates, start, { asOf });
    const share = opening.anchor ? ratio(amount * 1000n, BigInt(opening.anchor) * BigInt(count)) : null;
    let running = opening.anchor ? tlnFor(amount, opening.anchor) : null;
    const rows = months.map((month, i) => {
      const quote = reading(rates, month, { asOf });
      const base = { month, anchor: quote.anchor, reading: quote, installment: null, plannedTLN: share };
      if (quote.status !== 'known') {
        running = null;
        return { ...base, status: quote.status };
      }
      if (!share || (i === count - 1 && !running)) {
        return { ...base, status: 'blocked' };
      }

      // Dla wcześniejszych rat z nieznanym saldem nadal znamy ich
      // planowaną równą część TLN. Ostatecznej raty nie wyznaczamy z luką.
      let installment = centsFor(share, quote.anchor);
      if (running) {
        const due = settlementCents(running, quote.anchor);
        installment = i === count - 1 || installment > due ? due : installment;
        if (i !== count - 1) running = applyPayment(running, installment, quote.anchor).afterTLN;
        else running = ratio(0n);
      }
      return { ...base, installment, status: 'known' };
    });

    const fixedRows = fixedLoanSchedule(amount, annualRate, start, months);
    let talentKnownTotal = 0n;
    let comparableFixedTotal = 0n;
    let knownCount = 0;
    for (const [i, row] of rows.entries()) {
      if (row.status !== 'known') continue;
      talentKnownTotal += row.installment;
      comparableFixedTotal += fixedRows[i].installment;
      knownCount++;
    }
    const complete = knownCount === count;
    const fixedTotal = fixedRows.reduce((total, row) => total + row.installment, 0n);
    return {
      months, opening, rows, fixedRows, complete, knownCount, talentKnownTotal, comparableFixedTotal,
      talentTotal: complete ? talentKnownTotal : null,
      fixedTotal,
      difference: complete ? talentKnownTotal - fixedTotal : null,
      talentIRR: complete ? effectiveAnnualRate(amount, start, rows) : null,
      fixedIRR: effectiveAnnualRate(amount, start, fixedRows),
    };
  }

  function validatePayments(amount, start, payments, valuationMonth, asOf) {
    requireAmount(amount);
    monthDistance(start, valuationMonth);
    const cutoff = cutoffMonth(asOf);
    if (start > cutoff) throw new Error('Miesiąc wypłaty pożyczki nie może być przyszły.');
    if (!Array.isArray(payments)) throw new Error('Nieprawidłowy rejestr wpłat.');
    return payments.map((payment, inputIndex) => {
      requireAmount(payment.amount);
      monthDistance(start, payment.month);
      monthDistance(payment.month, valuationMonth);
      if (payment.month > cutoff) throw new Error('Nie można zapisać przyszłej wpłaty.');
      return { month: payment.month, amount: payment.amount, inputIndex };
    }).sort((a, b) => a.month.localeCompare(b.month) || a.inputIndex - b.inputIndex);
  }

  function computeLedger(rates, amount, start, payments, valuationMonth, { asOf, preview }) {
    const substitutions = [];
    function getReading(month) {
      const quote = reading(rates, month, { asOf, preview });
      if (quote.status === 'preview' && !substitutions.some(item => item.requestedMonth === month)) substitutions.push(quote);
      return quote;
    }
    const opening = getReading(start);
    const initialTLN = opening.anchor ? tlnFor(amount, opening.anchor) : null;
    let balance = initialTLN;
    let knownBalanceTLN = opening.status === 'known' ? balance : null;
    let knownBalanceMonth = knownBalanceTLN ? start : null;
    let knownBalancePLN = knownBalanceTLN ? amount : null;
    let knownPaymentsCount = 0;
    let paymentsTotal = 0n;
    let pendingCount = 0;
    let approximate = opening.status === 'preview';
    const rows = payments.map(payment => {
      paymentsTotal += payment.amount;
      const quote = getReading(payment.month);
      const base = { ...payment, anchor: quote.anchor, reading: quote, paymentTLN: null,
        appliedTLN: null, balanceTLN: null, balancePLN: null, overpaidPLN: null, beforePLN: null };
      if (!quote.anchor) {
        pendingCount++;
        balance = null;
        return { ...base, status: quote.status };
      }
      if (!balance) {
        pendingCount++;
        return { ...base, paymentTLN: tlnFor(payment.amount, quote.anchor), status: 'blocked' };
      }
      approximate ||= quote.status === 'preview';
      const applied = applyPayment(balance, payment.amount, quote.anchor);
      balance = applied.afterTLN;
      if (!approximate) {
        knownBalanceTLN = balance;
        knownBalanceMonth = payment.month;
        knownBalancePLN = applied.afterPLN;
        knownPaymentsCount++;
      }
      return {
        ...base, status: approximate ? 'preview' : 'known', paymentTLN: applied.paymentTLN,
        appliedTLN: applied.appliedTLN, beforePLN: applied.beforePLN,
        balanceTLN: balance, balancePLN: applied.afterPLN, overpaidPLN: applied.overpaidPLN,
      };
    });
    const valuationReading = getReading(valuationMonth);
    const balancePLN = balance && valuationReading.anchor ? centsFor(balance, valuationReading.anchor) : null;
    const complete = Boolean(initialTLN && pendingCount === 0 && balancePLN !== null);
    return {
      opening, initialTLN, rows, knownBalanceTLN, knownBalanceMonth, knownBalancePLN,
      knownPaymentsCount, paymentsTotal, pendingCount, balanceTLN: balance, balancePLN,
      valuationReading, complete, approximate: substitutions.length > 0, substitutions,
    };
  }

  // Strict zawsze używa kotwicy ZA miesiąc. Oczekująca wpłata blokuje
  // dalsze saldo. Preview opcjonalnie daje osobny, niewiążący scenariusz.
  function ledger(rates, amount, start, payments, valuationMonth, { asOf, preview = false } = {}) {
    const ordered = validatePayments(amount, start, payments, valuationMonth, asOf);
    const strict = computeLedger(rates, amount, start, ordered, valuationMonth, { asOf, preview: false });
    let estimate = null;
    if (preview && !strict.complete && strict.valuationReading.status !== 'future') {
      const candidate = computeLedger(rates, amount, start, ordered, valuationMonth, { asOf, preview: true });
      if (candidate.approximate) estimate = candidate;
    }
    return { ...strict, preview: estimate };
  }

  // Pola przed/po są poglądowe, gdy status=preview. Nie modyfikuje payments.
  function previewPayment(rates, amount, start, payments, next, { asOf, preview = true } = {}) {
    requireAmount(next.amount, true);
    const knownLedger = ledger(rates, amount, start, payments, next.month, { asOf, preview });
    const estimateLedger = knownLedger.preview;
    const selected = knownLedger.complete ? knownLedger : estimateLedger && estimateLedger.complete ? estimateLedger : null;
    const empty = {
      beforeTLN: null, beforePLN: null, fullRepaymentPLN: null, paymentTLN: null, appliedTLN: null, afterTLN: null,
      afterPLN: null, overpaidPLN: null, paymentsTotal: knownLedger.paymentsTotal,
      reading: knownLedger.valuationReading, knownLedger, estimate: null,
    };
    if (!selected) return { ...empty, status: knownLedger.valuationReading.status === 'future' ? 'future' : 'missing' };
    const quote = selected.valuationReading;
    const applied = applyPayment(selected.balanceTLN, next.amount, quote.anchor);
    const result = {
      ...applied, beforeTLN: selected.balanceTLN, reading: quote, paymentsTotal: knownLedger.paymentsTotal,
      substitutions: selected.substitutions,
    };
    return {
      ...result, status: selected.approximate ? 'preview' : 'known', knownLedger,
      estimate: selected.approximate ? result : null,
    };
  }

  return {
    parseAmount, parseRate, monthIndex, monthFromIndex, addMonths, monthDistance, todayWarsaw,
    withEffectiveRates, latestMonth, reading, announcedRate, formatTLN, roundRatio, calculateInvoice, bondValue, scheduleMonths,
    fixedLoanSchedule, effectiveAnnualRate, archivalLoan, ledger, previewPayment, MAX_INSTALLMENTS,
  };
});
