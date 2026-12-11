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

  function annualLoanScheduleThrough(rates, amount, start, through) {
    validateDates(start, through);
    const opening = rates[start.slice(0, 7)];
    const count = BigInt(LOAN_YEARS);
    const principal = amount / count;
    const remainder = Number(amount % count);
    return Array.from({length: LOAN_YEARS}, (_, i) => {
      const date = anniversary(start, i + 1);
      const nominal = principal + (i < remainder ? 1n : 0n);
      if (date > through) return {date, nominal, status: 'future'};
      const closing = rates[date.slice(0, 7)];
      if (!opening || !closing) return {date, nominal, status: 'missing'};
      return {date, nominal, status: 'known', talent: indexedAmount(nominal, opening[1], closing[1]), anchor: closing[1]};
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {parseAmount, calculate, annualLoanScheduleThrough};
    return;
  }

  const calculator = document.getElementById('contract-form');
  const rates = JSON.parse(document.getElementById('contract-rates').textContent);
  const amountField = calculator.querySelector('[name="amount"]');
  const calculateButton = document.getElementById('contract-calculate');
  const lastDecadeButton = document.getElementById('contract-last-decade');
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
  const todayParts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const today = ['year', 'month', 'day'].map(type => todayParts.find(part => part.type === type).value).join('-');

  const months = Object.keys(rates).sort();
  const [firstYear, firstMonth] = months[0].split('-').map(Number);
  const [todayYear, todayMonth] = today.split('-').map(Number);
  const loanMonths = Array.from({length: (todayYear - firstYear) * 12 + todayMonth - firstMonth + 1}, (_, i) =>
    new Date(Date.UTC(firstYear, firstMonth - 1 + i, 1)).toISOString().slice(0, 7));
  document.getElementById('contract-range').textContent =
    `Dostępne odczyty od ${months[0]} do ${months.at(-1)}. `;
  document.getElementById('contract-loan-range').textContent =
    `Stan na ${dateFormat.format(new Date(today))}. Ostatni dostępny odczyt Talenta jest za ${months.at(-1)}.`;

  function setOptions(select, placeholder, values, label = value => value) {
    const previous = select.value;
    select.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(label(value), value)));
    select.value = values.includes(previous) ? previous : '';
    select.disabled = values.length === 0;
  }

  function datePicker(id, periods, lastDay = '') {
    const [year, month, day] = document.getElementById(id).querySelectorAll('select');
    const years = [...new Set(periods.map(period => period.slice(0, 4)))].reverse();
    setOptions(year, 'Rok', years);

    function updateDays() {
      let count = year.value && month.value ? daysInMonth(Number(year.value), Number(month.value)) : 0;
      if (`${year.value}-${month.value}` === lastDay.slice(0, 7)) count = Number(lastDay.slice(8));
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
    return {
      read: () => year.value && month.value && day.value ? `${year.value}-${month.value}-${day.value}` : '',
      set(date) {
        const [yearValue, monthValue, dayValue] = date.split('-');
        year.value = yearValue;
        updateMonths();
        month.value = monthValue;
        updateDays();
        day.value = dayValue;
        resetResult();
      },
    };
  }

  const issueDate = datePicker('contract-issued', months);
  const paymentDate = datePicker('contract-paid', months);
  const loanDate = datePicker('contract-disbursed', loanMonths, today);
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
    const hasDates = mode === 'invoice' ? issueDate.read() && paymentDate.read() : loanDate.read();
    calculateButton.disabled = !amountField.value.trim() || !hasDates;
  }

  calculateButton.addEventListener('click', () => {
    if (calculateButton.disabled) return;
    try {
      const amount = parseAmount(amountField.value);
      if (mode === 'invoice') {
        const row = calculate(rates, amount, issueDate.read(), paymentDate.read());
        document.getElementById('contract-talent').textContent = formatPLN(row.talent);
        document.getElementById('contract-talent-readings').textContent =
          `Talent: ${index.format(row.from[1] / 1000)} pkt (${row.startMonth}) → ${index.format(row.to[1] / 1000)} pkt (${row.endMonth}).`;
        invoiceResult.hidden = false;
      } else {
        const schedule = annualLoanScheduleThrough(rates, amount, loanDate.read(), today);
        for (const [i, payment] of schedule.entries()) {
          const [date, anchor, installment] = loanRows[i];
          date.textContent = dateFormat.format(new Date(payment.date));
          if (payment.status === 'known') {
            anchor.textContent = plnRate.format(payment.anchor / 100_000);
            installment.textContent = formatPLN(payment.talent);
          } else {
            anchor.textContent = '—';
            installment.textContent = payment.status === 'future' ? 'Rata przyszła' : 'Brak odczytu';
          }
        }
        const known = schedule.filter(payment => payment.status === 'known');
        if (known.length) {
          const total = known.reduce((sum, payment) => sum + payment.talent, 0n);
          document.getElementById('contract-loan-total-label').textContent = known.length === LOAN_YEARS
            ? 'Łącznie do spłaty' : `Suma wyliczonych rat (${known.length} z ${LOAN_YEARS})`;
          document.getElementById('contract-loan-amount').textContent = formatPLN(total);
          loanTotal.hidden = false;
        }
      }
      status.textContent = 'Obliczono waloryzację Talentem.';
    } catch (error) {
      status.textContent = error.message;
    }
  });
  amountField.addEventListener('input', resetResult);
  const decadeStart = anniversary(today, -LOAN_YEARS);
  lastDecadeButton.disabled = !loanMonths.includes(decadeStart.slice(0, 7));
  lastDecadeButton.addEventListener('click', () => loanDate.set(decadeStart));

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
