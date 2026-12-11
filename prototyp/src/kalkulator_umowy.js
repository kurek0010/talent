// Osobna sekcja strony, działająca również bez wykresu i jego biblioteki.
(() => {
  const LOAN_YEARS = 10;

  function parseAmount(value) {
    const parts = value.trim().match(/^(\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.](\d{1,2}))?$/);
    if (!parts) throw new Error('Wpisz kwotę w PLN, np. 10 000,00.');
    const units = BigInt(parts[1].replace(/\D/g, ''));
    const amount = units * 100n + BigInt((parts[2] || '').padEnd(2, '0'));
    if (amount === 0n) throw new Error('Kwota początkowa musi być większa od zera.');
    return amount;
  }

  function isDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  // Dokładna arytmetyka w groszach, jeden raz na każdą płatność.
  function indexedAmount(amount, from, to) {
    const numerator = amount * BigInt(to);
    const denominator = BigInt(from);
    return (2n * numerator + denominator) / (2n * denominator);
  }

  function validateDates(start, end) {
    if (!isDate(start) || !isDate(end)) throw new Error('Podaj obie pełne daty.');
    if (start > end) throw new Error('Data rozliczenia nie może poprzedzać daty początkowej.');
  }

  function calculate(rates, amount, start, end) {
    validateDates(start, end);

    const startMonth = start.slice(0, 7);
    const endMonth = end.slice(0, 7);
    const from = rates[startMonth];
    const to = rates[endMonth];
    if (!from || !to) {
      const missing = [...new Set([startMonth, endMonth].filter(month => !rates[month]))];
      throw new Error(`Brak odczytu miesięcznego za ${missing.join(' i ')}.`);
    }

    return {
      nominal: amount,
      cpi: indexedAmount(amount, from[0], to[0]),
      talent: indexedAmount(amount, from[1], to[1]),
      from,
      to,
      startMonth,
      endMonth,
    };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function anniversary(date, offset) {
    const [yearText, month, day] = date.split('-');
    const year = Number(yearText) + offset;
    const lastDay = daysInMonth(year, Number(month));
    return `${year}-${month}-${String(Math.min(Number(day), lastDay)).padStart(2, '0')}`;
  }

  function annualLoanSchedule(rates, amount, start) {
    if (!isDate(start)) throw new Error('Podaj pełną datę wypłaty pożyczki.');
    const count = BigInt(LOAN_YEARS);
    const principal = amount / count;
    const remainder = Number(amount % count);
    return Array.from({length: LOAN_YEARS}, (_, i) => {
      const date = anniversary(start, i + 1);
      const payment = calculate(rates, principal + (i < remainder ? 1n : 0n), start, date);
      return {date, nominal: payment.nominal, talent: payment.talent, anchor: payment.to[1]};
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {parseAmount, calculate, annualLoanSchedule};
    return;
  }

  const calculator = document.getElementById('contract-form');
  const rates = JSON.parse(document.getElementById('contract-rates').textContent);
  const amountField = calculator.querySelector('[name="amount"]');
  const calculateButton = document.getElementById('contract-calculate');
  const modeButtons = calculator.querySelectorAll('[data-contract-mode]');
  const status = document.getElementById('contract-status');
  const invoiceDates = document.getElementById('contract-invoice-dates');
  const loanDates = document.getElementById('contract-loan-dates');
  const invoiceResult = document.getElementById('contract-result');
  const loanResult = document.getElementById('contract-loan-result');
  const loanTotal = document.getElementById('contract-loan-total');
  let mode = 'invoice';
  const currency = new Intl.NumberFormat('pl-PL', {
    style: 'currency', currency: 'PLN', useGrouping: 'always',
  });
  const index = new Intl.NumberFormat('pl-PL', {minimumFractionDigits: 3, maximumFractionDigits: 3});
  const plnRate = new Intl.NumberFormat('pl-PL', {minimumFractionDigits: 2, maximumFractionDigits: 5});
  const dateFormat = new Intl.DateTimeFormat('pl-PL', {dateStyle: 'short', timeZone: 'UTC'});
  const monthFormat = new Intl.DateTimeFormat('pl-PL', {month: 'long', timeZone: 'UTC'});

  const months = Object.keys(rates).sort();
  const loanMonths = months.filter(month => Array.from({length: LOAN_YEARS}, (_, i) =>
    anniversary(`${month}-01`, i + 1).slice(0, 7)).every(period => rates[period]));
  document.getElementById('contract-range').textContent =
    `Dostępne odczyty od ${months[0]} do ${months.at(-1)}. `;
  document.getElementById('contract-loan-range').textContent = loanMonths.length
    ? `Pełny harmonogram historyczny jest dostępny dla pożyczek wypłaconych od ${loanMonths[0]} do ${loanMonths.at(-1)}.`
    : 'Brakuje odczytów potrzebnych do wyliczenia dziesięciu rocznych rat.';

  function setOptions(select, placeholder, values, label = value => value) {
    const previous = select.value;
    select.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(label(value), value)));
    select.value = values.includes(previous) ? previous : '';
    select.disabled = values.length === 0;
  }

  function datePicker(id, periods) {
    const [year, month, day] = document.getElementById(id).querySelectorAll('select');
    const years = [...new Set(periods.map(period => period.slice(0, 4)))].reverse();
    setOptions(year, 'Rok', years);

    function updateDays() {
      const count = year.value && month.value ? daysInMonth(Number(year.value), Number(month.value)) : 0;
      const days = Array.from({length: count}, (_, i) => String(i + 1).padStart(2, '0'));
      setOptions(day, 'Dzień', days);
    }

    function updateMonths() {
      const available = periods.filter(period => period.slice(0, 4) === year.value).map(period => period.slice(5));
      setOptions(month, 'Miesiąc', available, value => monthFormat.format(new Date(Date.UTC(2000, Number(value) - 1))));
      updateDays();
    }

    updateMonths();
    year.addEventListener('change', () => { updateMonths(); resetResult(); });
    month.addEventListener('change', () => { updateDays(); resetResult(); });
    day.addEventListener('change', resetResult);
    return () => year.value && month.value && day.value ? `${year.value}-${month.value}-${day.value}` : '';
  }

  const issueDate = datePicker('contract-issued', months);
  const paymentDate = datePicker('contract-paid', months);
  const loanDate = datePicker('contract-disbursed', loanMonths);
  const body = document.getElementById('contract-loan-rows');
  const loanRows = Array.from({length: LOAN_YEARS}, (_, i) => {
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = String(i + 1);
    row.appendChild(heading);
    return [row.insertCell(), row.insertCell(), row.insertCell()];
  });

  function formatPLN(cents) {
    const fraction = String(cents % 100n).padStart(2, '0');
    return currency.formatToParts(cents / 100n).map(
      part => part.type === 'fraction' ? fraction : part.value
    ).join('');
  }

  function resetResult() {
    status.textContent = '';
    invoiceResult.hidden = true;
    loanTotal.hidden = true;
    for (const cells of loanRows) {
      for (const cell of cells) cell.textContent = '—';
    }
    const hasDates = mode === 'invoice' ? issueDate() && paymentDate() : loanDate();
    calculateButton.disabled = !amountField.value.trim() || !hasDates;
  }

  calculateButton.addEventListener('click', () => {
    if (calculateButton.disabled) return;
    try {
      const amount = parseAmount(amountField.value);
      if (mode === 'invoice') {
        const row = calculate(rates, amount, issueDate(), paymentDate());
        document.getElementById('contract-talent').textContent = formatPLN(row.talent);
        document.getElementById('contract-talent-readings').textContent =
          `Talent: ${index.format(row.from[1] / 1000)} pkt (${row.startMonth}) → ${index.format(row.to[1] / 1000)} pkt (${row.endMonth}).`;
        invoiceResult.hidden = false;
      } else {
        const schedule = annualLoanSchedule(rates, amount, loanDate());
        for (const [i, payment] of schedule.entries()) {
          const [date, anchor, installment] = loanRows[i];
          date.textContent = dateFormat.format(new Date(payment.date));
          anchor.textContent = plnRate.format(payment.anchor / 100_000);
          installment.textContent = formatPLN(payment.talent);
        }
        const total = schedule.reduce((sum, payment) => sum + payment.talent, 0n);
        document.getElementById('contract-loan-amount').textContent = formatPLN(total);
        loanTotal.hidden = false;
      }
      status.textContent = 'Obliczono waloryzację Talentem.';
    } catch (error) {
      status.textContent = error.message;
    }
  });
  amountField.addEventListener('input', resetResult);

  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      mode = button.dataset.contractMode;
      for (const option of modeButtons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      invoiceDates.hidden = mode !== 'invoice';
      loanDates.hidden = loanResult.hidden = mode !== 'loan';
      resetResult();
    });
    button.disabled = false;
  }
  amountField.disabled = false;
  resetResult();
})();
