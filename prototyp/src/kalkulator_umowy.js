// Osobna sekcja strony, działająca również bez wykresu i jego biblioteki.
(() => {
  const invoice = {amount: '100000', start: '2021-12-31', end: '2022-12-31'};
  const loan = {amount: '10000', start: '2026-05-31', end: '2026-09-30'};
  const DAY_MS = 86_400_000;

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

  function loanPaymentDates(amount, start, end) {
    validateDates(start, end);
    if (amount <= 0n) throw new Error('Kwota początkowa musi być większa od zera.');
    const startTime = Date.parse(start);
    const dayCount = (Date.parse(end) - startTime) / DAY_MS;
    // Najwyżej cztery wpłaty, każda w innym dniu i z co najmniej 1 gr kapitału.
    const count = Math.min(4, Math.max(1, dayCount), Number(amount));
    return Array.from({length: count}, (_, i) => {
      const offset = Math.floor(dayCount * (i + 1) / count);
      return new Date(startTime + offset * DAY_MS).toISOString().slice(0, 10);
    });
  }

  function loanInstallments(rates, amount = parseAmount(loan.amount), start = loan.start, end = loan.end) {
    const dates = loanPaymentDates(amount, start, end);
    const count = BigInt(dates.length);
    const principal = amount / count;
    const remainder = Number(amount % count);
    return dates.reduce((sum, date, i) => {
      const row = calculate(rates, principal + (i < remainder ? 1n : 0n), start, date);
      return {
        nominal: sum.nominal + row.nominal,
        cpi: sum.cpi + row.cpi,
        talent: sum.talent + row.talent,
      };
    }, {nominal: 0n, cpi: 0n, talent: 0n});
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {parseAmount, calculate, loanInstallments, loanPaymentDates, invoice, loan};
    return;
  }

  const calculator = document.getElementById('contract-form');
  const rates = JSON.parse(document.getElementById('contract-rates').textContent);
  const amountField = calculator.querySelector('[name="amount"]');
  const startField = calculator.querySelector('[name="start"]');
  const endField = calculator.querySelector('[name="end"]');
  const modeButtons = calculator.querySelectorAll('[data-contract-mode]');
  let mode = 'invoice';
  const months = Object.keys(rates).sort();
  const firstDay = `${months[0]}-01`;
  const [lastYear, lastMonth] = months.at(-1).split('-').map(Number);
  const lastDay = new Date(Date.UTC(lastYear, lastMonth, 0)).toISOString().slice(0, 10);
  for (const field of [startField, endField]) {
    field.min = firstDay;
    field.max = lastDay;
  }
  document.getElementById('contract-range').textContent =
    `Dostępne odczyty od ${months[0]} do ${months.at(-1)}. `;
  const status = document.getElementById('contract-status');
  const result = document.getElementById('contract-result');
  const loanNote = document.getElementById('contract-loan-note');
  const currency = new Intl.NumberFormat('pl-PL', {
    style: 'currency', currency: 'PLN', useGrouping: 'always',
  });
  const index = new Intl.NumberFormat('pl-PL', {minimumFractionDigits: 3, maximumFractionDigits: 3});
  const formatDate = new Intl.DateTimeFormat('pl-PL', {dateStyle: 'short', timeZone: 'UTC'});

  function formatPLN(cents) {
    const fraction = String(cents % 100n).padStart(2, '0');
    return currency.formatToParts(cents / 100n).map(
      part => part.type === 'fraction' ? fraction : part.value
    ).join('');
  }

  function render() {
    result.hidden = true;
    loanNote.hidden = true;
    let row;
    let totals;
    const start = startField.value;
    const end = endField.value;
    const installments = mode === 'loan';
    try {
      const amount = parseAmount(amountField.value);
      row = calculate(rates, amount, start, end);
      totals = installments ? loanInstallments(rates, amount, start, end) : row;
    } catch (error) {
      status.textContent = error.message;
      return;
    }

    for (const method of ['nominal', 'cpi', 'talent']) {
      document.getElementById(`contract-${method}`).textContent = formatPLN(totals[method]);
    }
    for (const [position, method] of ['cpi', 'talent'].entries()) {
      document.getElementById(`contract-${method}-readings`).textContent =
        installments
          ? `Odczyt początkowy: ${index.format(row.from[position] / 1000)} pkt`
          : `${index.format(row.from[position] / 1000)} → ${index.format(row.to[position] / 1000)} pkt`;
    }
    status.textContent = `Odczyty za ${row.startMonth} i ${row.endMonth}.`;
    result.hidden = false;

    if (installments) {
      const dates = loanPaymentDates(row.nominal, start, end);
      loanNote.textContent = 'Terminy rat: ' + dates.map(date => formatDate.format(new Date(date))).join(', ') + '.';
      loanNote.hidden = false;
    }
  }

  function update() {
    if (amountField.value && startField.value && endField.value) {
      render();
    } else {
      status.textContent = '';
      result.hidden = true;
    }
  }
  calculator.addEventListener('input', update);
  calculator.addEventListener('change', update);

  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      mode = button.dataset.contractMode;
      for (const option of modeButtons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      update();
    });
    button.disabled = false;
  }
  for (const field of [amountField, startField, endField]) field.disabled = false;
  update();
})();
