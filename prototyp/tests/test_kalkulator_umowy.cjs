const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const {parseAmount, calculate, annualLoanScheduleThrough} = require('../src/kalkulator_umowy.js');

const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const data = /<script type="application\/json" id="contract-rates">([^<]+)<\/script>/.exec(html);
const rates = JSON.parse(data[1]);

function amounts(input) {
  const {nominal, cpi, talent} = calculate(
    rates, parseAmount(input.amount), input.start, input.end
  );
  return {nominal, cpi, talent};
}

test('faktura roczna jest waloryzowana według miesięcznych odczytów', () => {
  assert.deepEqual(amounts({amount: '100000', start: '2021-12-31', end: '2022-12-31'}),
    {nominal: 10000000n, cpi: 11681492n, talent: 11427561n});
});

test('pożyczka rozlicza dziesięć rocznych rat według odczytów za miesiące spłat', () => {
  const rows = annualLoanScheduleThrough(rates, 5000000n, '2016-10-31', '2026-10-31');
  assert.equal(rows.length, 10);
  assert.equal(rows[0].date, '2017-10-31');
  assert.equal(rows.at(-1).date, '2026-10-31');
  assert.equal(rows.reduce((sum, row) => sum + row.nominal, 0n), 5000000n);
  const start = BigInt(rates['2016-10'][1]);
  const end = BigInt(rates['2026-10'][1]);
  assert.equal(rows.at(-1).talent, (2n * 500000n * end + start) / (2n * start));
  const missing = annualLoanScheduleThrough({...rates, '2022-10': undefined}, 5000000n, '2016-10-31', '2026-10-31');
  assert.equal(missing[5].status, 'missing');
});

test('harmonogram zachowuje grosze kapitału i obsługuje datę 29 lutego', () => {
  const rows = annualLoanScheduleThrough(rates, 12341n, '2016-02-29', '2026-02-28');
  assert.equal(rows[0].date, '2017-02-28');
  assert.equal(rows[3].date, '2020-02-29');
  assert.equal(rows[0].nominal, 1235n);
  assert.equal(rows.at(-1).nominal, 1234n);
  assert.equal(rows.reduce((sum, row) => sum + row.nominal, 0n), 12341n);
});

test('harmonogram na wybraną datę rozróżnia przyszłe raty od brakujących odczytów', () => {
  const readings = {'2017-12': [100, 100], '2018-12': [100, 120], '2027-12': [100, 150]};
  const rows = annualLoanScheduleThrough(readings, 5000000n, '2017-12-11', '2019-12-11');
  assert.equal(rows.length, 10);
  assert.deepEqual(rows[0], {date: '2018-12-11', nominal: 500000n, status: 'known', talent: 600000n, anchor: 120});
  assert.equal(rows[1].status, 'missing');
  assert.equal(rows.at(-1).status, 'future');
});

test('kalkulator czeka na kliknięcie i pokazuje dziesięć wierszy już po wyborze pożyczki', () => {
  const elements = new Map();
  function makeElement() {
    return {
      value: '', hidden: true, events: {},
      addEventListener(event, handler) { this.events[event] = handler; },
      setAttribute(name, value) { this[name] = value; },
      replaceChildren(...options) { this.options = options; },
    };
  }
  function element(id) {
    if (!elements.has(id)) elements.set(id, makeElement());
    return elements.get(id);
  }
  const calculator = element('contract-form');
  const amount = element('amount');
  const buttons = ['invoice', 'loan'].map(mode => ({...element(mode), dataset: {contractMode: mode}}));
  calculator.querySelector = () => amount;
  calculator.querySelectorAll = () => buttons;
  const pickers = {};
  for (const id of ['contract-issued', 'contract-paid', 'contract-disbursed']) {
    pickers[id] = Array.from({length: 3}, makeElement);
    element(id).querySelectorAll = () => pickers[id];
  }
  const rows = [];
  element('contract-loan-rows').insertRow = () => {
    const row = [];
    rows.push(row);
    return {appendChild(cell) { row.push(cell); }, insertCell() {
      const cell = makeElement();
      row.push(cell);
      return cell;
    }};
  };
  const ratesAsOfTestDate = Object.fromEntries(Object.entries(rates).filter(([month]) => month <= '2026-10'));
  element('contract-rates').textContent = JSON.stringify(ratesAsOfTestDate);
  const script = /<script id="contract-script">([\s\S]*?)<\/script>/.exec(html)[1];
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-11T12:00:00Z'])); }
  }
  vm.runInNewContext(script, {
    Date: TestDate,
    document: {getElementById: element, createElement: makeElement},
    Option: function(text, value) { this.text = text; this.value = value; },
  });
  const compute = element('contract-calculate');
  function choose(id, date) {
    for (const [i, value] of date.split('-').entries()) {
      const field = pickers[id][i];
      assert.ok(field.options.some(option => option.value === value));
      field.value = value;
      field.events.change();
    }
  }

  assert.equal(compute.disabled, true);
  amount.value = '100000';
  amount.events.input();
  choose('contract-issued', '2021-12-31');
  assert.equal(compute.disabled, true);
  choose('contract-paid', '2023-12-31');
  assert.equal(element('contract-result').hidden, true);
  assert.equal(compute.disabled, false);
  compute.events.click();
  assert.match(element('contract-talent').textContent, /125\s092,45/);
  buttons[1].events.click();
  assert.equal(element('contract-loan-result').hidden, false);
  assert.equal(rows.length, 10);
  assert.equal(rows.at(-1)[1].textContent, '—');
  assert.equal(amount.value, '100000');
  choose('contract-disbursed', '2016-10-31');
  assert.equal(element('contract-loan-total').hidden, true);
  compute.events.click();
  assert.match(rows.at(-1)[1].textContent, /31\.10\.2026/);
  assert.equal(element('contract-loan-total').hidden, false);
  element('contract-last-decade').events.click();
  assert.deepEqual(pickers['contract-disbursed'].map(field => field.value), ['2016', '12', '11']);
  assert.equal(element('contract-loan-total').hidden, true);
  compute.events.click();
  assert.equal(rows.at(-1)[1].textContent, '11.12.2026');
  assert.equal(rows.at(-1)[3].textContent, 'Brak odczytu');
  assert.equal(element('contract-loan-total-label').textContent, 'Suma wyliczonych rat (9 z 10)');
  choose('contract-disbursed', '2026-12-11');
  compute.events.click();
  assert.equal(rows[0][3].textContent, 'Rata przyszła');
  assert.equal(element('contract-loan-total').hidden, true);
  buttons[0].events.click();
  assert.equal(pickers['contract-paid'][0].value, '2023');
});

test('daty z tego samego miesiąca dają te same odczyty i kwotę', () => {
  assert.deepEqual(amounts({amount: '1 234,56', start: '2022-02-01', end: '2022-02-28'}),
    {nominal: 123456n, cpi: 123456n, talent: 123456n});
});

test('kalkulator odrzuca brak odczytu i nieprawidłowe daty', () => {
  const newest = new Date(Object.keys(rates).sort().at(-1) + '-01');
  newest.setUTCMonth(newest.getUTCMonth() + 1);
  const nextMonth = newest.toISOString().slice(0, 10);
  assert.throws(() => calculate(rates, 10000n, '1995-12-31', nextMonth),
    {message: `Brak odczytu miesięcznego za 1995-12 i ${nextMonth.slice(0, 7)}.`});
  assert.throws(() => calculate(rates, 10000n, '2022-02-01', '2022-02-29'), /pełne daty/);
  assert.throws(() => calculate(rates, 10000n, '2022-01-02', '2022-01-01'), /poprzedzać/);
  const gap = Object.assign({}, rates);
  delete gap['2022-06'];
  assert.throws(() => calculate(gap, 10000n, '2022-05-30', '2022-06-01'), /2022-06/);
});

test('ułamek grosza jest zaokrąglany jednokrotnie, połówki w górę', () => {
  const example = {'2024-01': [8, 8], '2024-02': [10, 6]};
  const result = calculate(example, parseAmount('0,02'), '2024-01-01', '2024-02-01');
  assert.equal(result.cpi, 3n);
  assert.equal(result.talent, 2n);
  assert.equal(parseAmount('9 007 199 254 740 993,01'), 900719925474099301n);
});

test('przyjmuje polski i kropkowy zapis kwot oraz odrzuca błędne formaty', () => {
  assert.equal(parseAmount('1\u202f042,50'), 104250n);
  assert.equal(parseAmount('1042.5'), 104250n);
  for (const text of ['0', '-1', '12 34,00', '100.001', '1e3', '']) {
    assert.throws(() => parseAmount(text));
  }
});
