const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const {parseAmount, calculate, loanInstallments, loanPaymentDates, invoice, loan} = require('../src/kalkulator_umowy.js');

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
  assert.deepEqual(amounts(invoice), {nominal: 10000000n, cpi: 11681492n, talent: 11427561n});
});

test('pożyczka odróżnia płatność jednorazową od sumy czterech rat', () => {
  assert.deepEqual(amounts(loan), {nominal: 1000000n, cpi: 996999n, talent: 1003200n});
  assert.deepEqual(loanInstallments(rates), {nominal: 1000000n, cpi: 997000n, talent: 1002612n});
});

test('harmonogram pożyczki korzysta z nowych dat i zachowuje wszystkie grosze kapitału', () => {
  const start = '2022-01-01';
  const end = '2022-05-01';
  const readings = {'2022-01': [100, 100], '2022-03': [120, 160], '2022-04': [130, 80], '2022-05': [140, 200]};
  assert.deepEqual(loanPaymentDates(10001n, start, end), ['2022-01-31', '2022-03-02', '2022-04-01', end]);
  assert.deepEqual(loanInstallments(readings, 10001n, start, end),
    {nominal: 10001n, cpi: 12251n, talent: 13501n});
  assert.throws(() => loanInstallments({...readings, '2022-03': undefined}, 10001n, start, end), /2022-03/);
});

test('krótki termin i mała kwota ograniczają liczbę rat', () => {
  assert.deepEqual(loanPaymentDates(1000n, '2022-01-01', '2022-01-03'), ['2022-01-02', '2022-01-03']);
  assert.deepEqual(loanPaymentDates(1n, '2022-01-01', '2022-05-01'), ['2022-05-01']);
  assert.deepEqual(loanPaymentDates(1000n, '2022-01-01', '2022-01-01'), ['2022-01-01']);
});

test('zmiana rodzaju rozliczenia nie nadpisuje kwoty ani dat wpisanych przez użytkownika', () => {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      value: '', hidden: true, events: {},
      addEventListener(event, handler) { this.events[event] = handler; },
      setAttribute(name, value) { this[name] = value; },
    });
    return elements.get(id);
  }
  const calculator = element('contract-form');
  const fields = {amount: element('amount'), start: element('start'), end: element('end')};
  const buttons = ['invoice', 'loan'].map(mode => ({...element(mode), dataset: {contractMode: mode}}));
  calculator.querySelector = selector => fields[selector.match(/name="(\w+)"/)[1]];
  calculator.querySelectorAll = () => buttons;
  element('contract-rates').textContent = data[1];
  const script = /<script id="contract-script">([\s\S]*?)<\/script>/.exec(html)[1];
  vm.runInNewContext(script, {document: {getElementById: element}});

  assert.ok(Object.values(fields).every(field => field.value === ''));
  assert.equal(element('contract-result').hidden, true);
  fields.amount.value = '100000';
  fields.start.value = '2021-12-31';
  fields.end.value = '2023-12-31';
  calculator.events.input();
  assert.match(element('contract-talent').textContent, /125\s092,45/);
  buttons[1].events.click();
  assert.equal(fields.amount.value, '100000');
  assert.equal(fields.start.value, '2021-12-31');
  assert.equal(fields.end.value, '2023-12-31');
  assert.equal(buttons[1]['aria-pressed'], 'true');
  assert.equal(element('contract-loan-note').hidden, false);
  assert.match(element('contract-loan-note').textContent, /31\.12\.2023/);
  fields.end.value = '';
  calculator.events.change();
  assert.equal(element('contract-result').hidden, true);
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
