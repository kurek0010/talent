const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const c = require('../src/kalkulator_core.js');

const asOf = '2025-01';
const rates = {
  '2024-01': [100000, 400000],
  '2024-06': [110000, 500000],
  '2024-07': [120000, 600000],
  '2024-12': [130000, 700000],
  '2025-02': [150000, 800000], // nawet jeśli fixture zawiera przyszły odczyt, nie używamy go
};
const P = 1000000n; // 10 000 PLN
const payments = [
  { month: '2024-06', amount: 300000n },
  { month: '2024-07', amount: 240000n },
];
const tln = (n, d = 1n) => ({ n: BigInt(n), d: BigInt(d) });
const approx = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) < tolerance, String(actual) + ' ≈ ' + expected);

test('walidacja miesiąca, miesiące graniczne roku i strefa Warszawy', () => {
  assert.equal(c.monthDistance('2023-12', '2024-02'), 2);
  assert.equal(c.addMonths('2023-12', 2), '2024-02');
  assert.equal(c.addMonths('2025-01', -1), '2024-12');
  assert.equal(c.monthFromIndex(c.monthIndex('0099-12')), '0099-12');
  for (const month of ['', '2024-00', '2024-13', '2024-1', '2024-01-31', '0000-01']) {
    assert.throws(() => c.monthIndex(month), /rok i miesiąc/);
  }
  assert.throws(() => c.monthDistance('2024-02', '2024-01'), /poprzedzać/);
  assert.deepEqual(c.todayWarsaw(new Date('2024-12-31T23:30:00Z')), { date: '2025-01-01', month: '2025-01' });
  assert.deepEqual(c.todayWarsaw(new Date('2024-06-30T22:30:00Z')), { date: '2024-07-01', month: '2024-07' });
});

test('pieniądze w groszach i polskie formaty, brak utraty precyzji BigInt', () => {
  assert.equal(c.parseAmount('1\u202f042,50'), 104250n);
  assert.equal(c.parseAmount('1042.5'), 104250n);
  assert.equal(c.parseAmount('9 007 199 254 740 993,01'), 900719925474099301n);
  assert.equal(c.parseRate('7,25'), 725n);
  for (const text of ['0', '-1', '12 34,00', '1.001', '1e3', '']) assert.throws(() => c.parseAmount(text));
  assert.throws(() => c.parseRate('-2'));
  assert.equal(c.formatTLN(tln(1500n)), '1\u00a0500,00');
  assert.equal(c.formatTLN(tln(1n, 3n), 5), '0,33333');
  assert.equal(c.formatTLN(tln(900719925474099301n, 100n)), '9\u00a0007\u00a0199\u00a0254\u00a0740\u00a0993,01');
});

test('odczyt dokładny, brak, podgląd i przyszły miesiąc rozróżnione', () => {
  assert.equal(c.latestMonth(rates, asOf), '2024-12');
  assert.equal(c.reading(rates, '2024-06', { asOf }).anchor, 500000);
  assert.equal(c.reading(rates, '2025-01', { asOf }).status, 'missing');
  assert.deepEqual(c.reading(rates, '2025-01', { asOf, preview: true }), {
    requestedMonth: '2025-01', month: '2024-12', price: 130000, anchor: 700000, status: 'preview',
  });
  assert.equal(c.reading(rates, '2024-05', { asOf, preview: true }).month, '2024-01');
  assert.equal(c.reading(rates, '2023-12', { asOf, preview: true }).status, 'missing');
  assert.equal(c.reading(rates, '2025-02', { asOf, preview: true }).status, 'future');
});

test('faktura: nominalna, CPI i Talent; ten sam miesiąc pozostawia kwotę', () => {
  const calc = c.calculateInvoice(rates, P, '2024-01', '2024-06', { asOf });
  assert.equal(calc.nominal, P);
  assert.equal(calc.cpi, 1100000n);
  assert.equal(calc.talent, 1250000n);
  assert.equal(calc.status, 'known');
  const same = c.calculateInvoice(rates, 123456n, '2024-06', '2024-06', { asOf });
  assert.equal(same.cpi, 123456n);
  assert.equal(same.talent, 123456n);
  const old = c.calculateInvoice({'2026-10': [371552, 582530], '2026-11': [370809, 581947]},
    1000000n, '2026-10', '2026-11', {asOf: '2026-12'});
  assert.equal(old.talent, 998999n);
  assert.throws(() => c.calculateInvoice(rates, P, '2024-06', '2024-01', { asOf }), /poprzedzać/);
});

test('faktura z bieżącym brakiem nie tworzy fikcyjnej kotwicy', () => {
  const strict = c.calculateInvoice(rates, P, '2024-01', '2025-01', { asOf });
  assert.equal(strict.status, 'missing');
  assert.equal(strict.talent, null);
  const preview = c.calculateInvoice(rates, P, '2024-01', '2025-01', {asOf, preview: true});
  assert.equal(preview.status, 'preview');
  assert.equal(preview.talent, 1750000n);
  assert.equal(preview.to.month, '2024-12');
  assert.equal(preview.to.requestedMonth, '2025-01');
  assert.equal(c.calculateInvoice(rates, P, '2024-01', '2025-02', {asOf, preview: true}).status, 'future');
});

test('połówki grosza w górę, benchmark obligacji między końcami miesiąca ACT/365', () => {
  const result = c.calculateInvoice({'2024-01':[8, 8], '2024-02':[10, 6]},
    2n, '2024-01', '2024-02', {asOf});
  assert.equal(result.cpi, 3n);
  assert.equal(result.talent, 2n);
  // Jeden dzień stycznia (4% + 1pp), 28 dni lutego (6% + 1pp) w roku przestępnym.
  const market = {'2024-01':400, '2024-02':600};
  assert.deepEqual(c.bondValue(market, 3650000n, '2024-01', '2024-02'),
    {days: 29, interest: 20100n, total:3670100n, annualRate: 201 / 29});
  assert.deepEqual(c.bondValue({}, P, '2024-01', '2024-02'), {missing:'2024-01'});
  assert.deepEqual(c.bondValue({}, P, '2024-02', '2024-02'), {days:0, interest:0n, total:P, annualRate:null});
});

test('7 kolejnych rat równomiernie rozłożonych na 120 miesięcy, ostatnia na końcu', () => {
  const months = c.scheduleMonths('2016-02', '2026-02', 7);
  assert.equal(months.length, 7);
  assert.equal(months[0], '2017-08'); // ceil(120/7)=18
  assert.equal(months.at(-1), '2026-02');
  assert.ok(months.every((month, i) => !i || month > months[i-1]));
  assert.throws(() => c.scheduleMonths('2024-01', '2025-01', 13), /Liczba rat/);
  assert.throws(() => c.scheduleMonths('2024-01', '2024-01', 1), /Liczba rat/);
});

test('archiwalne: kapitał w TLN, kompletna symulacja, końcowy grosz', () => {
  const values = {'2024-01':[100,100], '2024-02':[100,100], '2024-03':[100,100], '2024-04':[100,100]};
  const a = c.archivalLoan(values, 100n, '2024-01', '2024-04', 3, 0n, {asOf});
  assert.equal(a.complete, true);
  assert.deepEqual(a.rows.map(r => r.installment), [33n, 33n, 34n]);
  assert.equal(a.talentTotal, 100n);
  assert.equal(a.fixedTotal, 100n);
  assert.equal(a.fixedRows.at(-1).balance, 0n);
  assert.equal(a.difference, 0n);
  assert.equal(a.talentIRR, 0);
  assert.equal(a.fixedIRR, 0);
  const fluctuation = c.archivalLoan(rates, P, '2024-01', '2024-12', 2, 0n, {asOf});
  assert.deepEqual(fluctuation.rows.map(row => row.month), ['2024-07','2024-12']);
  assert.deepEqual(fluctuation.rows.map(row => row.installment), [750000n,875000n]);
  assert.equal(fluctuation.talentTotal, 1625000n);
  assert.equal(fluctuation.fixedTotal, P);
});

test('archiwalne: gdy luka, nie wyznaczaj finalnego wyrównania, sumy ani IRR TLN', () => {
  const values = {'2024-01':[100,100], '2024-03':[110,120], '2024-04':[120,130]};
  const a = c.archivalLoan(values, 30000n, '2024-01', '2024-04', 3, 0n, {asOf});
  assert.deepEqual(a.rows.map(row => row.status), ['missing', 'known', 'blocked']);
  assert.equal(a.knownCount, 1);
  assert.equal(a.talentKnownTotal, 12000n);
  assert.equal(a.comparableFixedTotal, 10000n);
  assert.equal(a.talentTotal, null);
  assert.equal(a.talentIRR, null);
  assert.equal(a.difference, null);
  const f = c.archivalLoan(rates, P, '2024-12','2025-02',2,0n,{asOf});
  assert.deepEqual(f.rows.map(row => row.status), ['missing','future']);
  assert.equal(f.talentIRR, null);
});

test('stała stopa kwartalna zachowuje stary benchmark; nieregularne odstępy jawne', () => {
  const dates = c.scheduleMonths('2016-10','2026-10',40);
  const regular = c.fixedLoanSchedule(5000000n,c.parseRate('10'), '2016-10', dates);
  assert.deepEqual(regular[0], {month:'2017-01',interest:125000n,installment:199181n,balance:4925819n});
  assert.equal(regular[1].interest, 123145n);
  assert.equal(regular.at(-1).balance, 0n);
  assert.equal(regular.reduce((sum,row) => sum + row.installment, 0n), 7967250n);
  const irregular = c.fixedLoanSchedule(120000n, c.parseRate('12'), '2024-01', ['2024-03', '2024-04']);
  assert.equal(irregular[0].interest, 2400n);
  assert.equal(irregular[1].interest, c.roundRatio(irregular[0].balance * 1200n, 120000n));
  assert.equal(irregular.at(-1).balance, 0n);
});

test('IRR roczny dodatni, ujemny, miesięcznie annualizowany i zerowy', () => {
  approx(c.effectiveAnnualRate(10000n,'2023-12',[{month:'2024-12',installment:11000n}]), 0.1);
  approx(c.effectiveAnnualRate(10000n,'2023-12',[{month:'2024-12',installment:9000n}]), -0.1);
  approx(c.effectiveAnnualRate(10000n,'2024-01',[{month:'2024-02',installment:10100n}]), 1.01 ** 12 - 1);
  assert.equal(c.effectiveAnnualRate(10000n,'2024-01',[{month:'2024-02',installment:10000n}]), 0);
  assert.equal(c.effectiveAnnualRate(10000n,'2024-01',[{month:'2024-02',installment:null}]), null);
  assert.equal(c.effectiveAnnualRate(10000n,'2024-01',[{month:'2024-02',installment:0n}]), null);
});

test('ledger: dokładne saldo TLN po dwóch niejednakowych wpłatach i wycena', () => {
  const l = c.ledger(rates, P, '2024-01', payments, '2024-12', {asOf, preview:true});
  assert.deepEqual(l.initialTLN, tln(2500n));
  assert.deepEqual(l.rows[0].paymentTLN, tln(600n));
  assert.deepEqual(l.rows[1].paymentTLN, tln(400n));
  assert.deepEqual(l.balanceTLN, tln(1500n));
  assert.equal(l.balancePLN, 1050000n);
  assert.equal(l.paymentsTotal, 540000n);
  assert.equal(l.complete, true);
  assert.equal(l.preview, null);
  assert.equal(l.knownBalanceMonth, '2024-07');
  assert.equal(l.knownBalancePLN, 900000n);
});

test('ledger sortuje stabilnie, wiele wpłat w miesiącu, cofnięcie i usunięcie', () => {
  const list = [
    {month:'2024-07',amount:240000n}, {month:'2024-06',amount:100000n}, {month:'2024-06',amount:200000n},
  ];
  const l = c.ledger(rates, P, '2024-01', list, '2024-12', {asOf});
  assert.deepEqual(l.rows.map(r => r.inputIndex), [1,2,0]);
  assert.deepEqual(l.balanceTLN, tln(1500n));
  assert.deepEqual(list.map(r => r.month), ['2024-07','2024-06','2024-06']);
  const reverted = c.ledger(rates,P,'2024-01',list.slice(1),'2024-12',{asOf});
  assert.deepEqual(reverted.balanceTLN,tln(1900n));
});

test('nadpłata jawna, ostatni grosz wyrównuje ułamkowe saldo, nigdy ujemny dług', () => {
  const l = c.ledger(rates,P,'2024-01', [...payments,{month:'2024-12',amount:1100000n}], '2024-12',{asOf});
  assert.deepEqual(l.balanceTLN,tln(0n));
  assert.equal(l.balancePLN,0n);
  assert.equal(l.rows.at(-1).overpaidPLN,50000n);
  const odd = {'2024-01':[1,300000], '2024-02':[1,100000]};
  const closure = c.ledger(odd,100n,'2024-01',[{month:'2024-02',amount:33n}],'2024-02',{asOf});
  assert.deepEqual(closure.balanceTLN,tln(0n));
  assert.equal(closure.rows[0].overpaidPLN,0n);
});

test('podgląd wpłaty dla brakującego aktualnego miesiąca: rozróżnij prognozę i zapis', () => {
  const p = c.previewPayment(rates,P,'2024-01',payments,{month:'2025-01',amount:350000n},{asOf});
  assert.equal(p.status,'preview');
  assert.equal(p.beforePLN,1050000n);
  assert.deepEqual(p.paymentTLN,tln(500n));
  assert.deepEqual(p.afterTLN,tln(1000n));
  assert.equal(p.afterPLN,700000n);
  assert.equal(p.paymentsTotal,540000n);
  assert.equal(p.knownLedger.balancePLN,null);
  assert.equal(p.reading.month,'2024-12');
  assert.equal(payments.length,2);
  const saved = [...payments,{month:'2025-01',amount:350000n}];
  const pending = c.ledger(rates,P,'2024-01',saved,'2025-01',{asOf,preview:true});
  assert.equal(pending.complete,false);
  assert.equal(pending.rows.at(-1).status,'missing');
  assert.equal(pending.rows.at(-1).paymentTLN,null);
  assert.equal(pending.balanceTLN,null);
  assert.equal(pending.balancePLN,null);
  assert.deepEqual(pending.knownBalanceTLN,tln(1500n));
  assert.equal(pending.paymentsTotal,890000n);
  assert.deepEqual(pending.preview.balanceTLN,tln(1000n));
  assert.equal(pending.preview.balancePLN,700000n);
  const resolved = c.ledger({...rates,'2025-01':[140000,800000]},
    P,'2024-01',saved,'2025-01',{asOf,preview:true});
  assert.equal(resolved.complete,true);
  assert.deepEqual(resolved.balanceTLN,tln(2125n,2n)); // 1500-3500/8=1062.5
  assert.equal(resolved.balancePLN,850000n);
  assert.equal(resolved.preview,null);
});

test('spłata całkowita wg podglądu nie jest ostatecznym rozliczeniem', () => {
  const p = c.previewPayment(rates,P,'2024-01',payments,{month:'2025-01',amount:1050000n},{asOf});
  assert.equal(p.status,'preview');
  assert.equal(p.afterPLN,0n);
  const l = c.ledger(rates,P,'2024-01',[...payments,{month:'2025-01',amount:1050000n}],'2025-01',{asOf,preview:true});
  assert.equal(l.complete,false);
  assert.equal(l.balancePLN,null);
  assert.equal(l.preview.balancePLN,0n);
  assert.equal(l.rows.at(-1).status,'missing');
});

test('brak odczytu za miesiąc wypłaty: kapitał i zweryfikowane saldo nieznane', () => {
  const l = c.ledger(rates,P,'2024-05',payments,'2024-12',{asOf,preview:true});
  assert.equal(l.initialTLN,null);
  assert.equal(l.knownBalanceTLN,null);
  assert.equal(l.knownBalancePLN,null);
  assert.equal(l.knownBalanceMonth,null);
  assert.equal(l.balanceTLN,null);
  assert.equal(l.pendingCount,2);
  assert.deepEqual(l.rows.map(row=>row.status),['blocked','blocked']);
  assert.equal(l.preview.approximate,true);
  assert.equal(l.preview.opening.month,'2024-01');
  assert.equal(l.preview.knownBalanceTLN,null);
  const p=c.previewPayment(rates,P,'2024-05',payments,{month:'2024-12',amount:1050000n},{asOf});
  assert.equal(p.status,'preview');
  assert.equal(p.afterPLN,0n);
  assert.equal(p.knownLedger.knownBalanceTLN,null);
});

test('czekamy też na starszą wpłatę: późniejszy odczyt nie daje ścisłego salda', () => {
  const list = [{month:'2024-05',amount:100000n}, ...payments];
  const l = c.ledger(rates,P,'2024-01',list,'2024-12',{asOf,preview:true});
  assert.equal(l.complete,false);
  assert.deepEqual(l.rows.map(r=>r.status),['missing','blocked','blocked']);
  assert.equal(l.knownBalanceMonth,'2024-01');
  assert.deepEqual(l.knownBalanceTLN,tln(2500n));
  assert.equal(l.balanceTLN,null);
  assert.equal(l.preview.complete,true);
  assert.deepEqual(l.preview.rows.map(r=>r.status),['preview','preview','preview']);
  assert.deepEqual(l.preview.balanceTLN,tln(1250n));
});

test('nieprawidłowa/przyszła chronologia; przyszła kotwica nie jest prognozą', () => {
  assert.throws(() => c.ledger(rates,P,'2024-01',[{month:'2025-02',amount:1n}],'2025-02',{asOf}),/przyszłej/);
  assert.throws(() => c.ledger(rates,P,'2025-02',[],'2025-02',{asOf}),/przyszły/);
  assert.throws(() => c.ledger(rates,P,'2024-01',payments,'2024-06',{asOf}),/poprzedzać/);
  const f=c.previewPayment(rates,P,'2024-01',payments,{month:'2025-02',amount:1n},{asOf});
  assert.equal(f.status,'future');
  assert.equal(f.afterPLN,null);
});

test('core działa również jako wklejony skrypt w przeglądarce bez CommonJS', () => {
  const source = fs.readFileSync(path.join(__dirname,'../src/kalkulator_core.js'),'utf8');
  const sandbox = {};
  vm.runInNewContext(source,sandbox);
  assert.equal(sandbox.TalentCalc.parseAmount('100,00'),10000n);
  assert.equal(sandbox.TalentCalc.calculateInvoice(rates,P,'2024-01','2024-06',{asOf}).talent,1250000n);
});

test('pełna spłata podaje wykonalną kwotę z groszowym wyrównaniem', () => {
  const ordinary = c.previewPayment(rates,P,'2024-01',payments,{month:'2024-12',amount:0n},{asOf});
  assert.equal(ordinary.fullRepaymentPLN,1050000n);
  const tiny = {'2024-01':[1,300000], '2024-02':[1,100000]};
  const p = c.previewPayment(tiny,1n,'2024-01',[],{month:'2024-02',amount:0n},{asOf});
  assert.equal(p.beforePLN,0n);
  assert.deepEqual(p.beforeTLN,tln(1n,300n));
  assert.equal(p.fullRepaymentPLN,1n);
  const cleared = c.ledger(tiny,1n,'2024-01',[{month:'2024-02',amount:p.fullRepaymentPLN}],'2024-02',{asOf});
  assert.deepEqual(cleared.balanceTLN,tln(0n));
  assert.equal(cleared.rows[0].overpaidPLN,0n);
  const archive = c.archivalLoan(tiny,1n,'2024-01','2024-02',1,0n,{asOf});
  assert.equal(archive.talentTotal,1n);
});

// TIP: od 2027-01 obowiązuje ostatni ogłoszony TLN sprzed początku
// miesiąca. Testuje to oddzielnie od niezmienionych symulacji ex post.
const oldReadings = {
  '2026-09':[369000,580000],
  '2026-10':[371552,582530],
  '2026-11':[370809,581947],
  '2027-01':[900000,999999], // nie ma prawa przedostać się do nowej serii rozliczeń
};
const publicationOct={price:371552,anchor:582530,observationMonth:'2026-10',publishedOn:'2026-12-11'};
const publicationNov={price:370809,anchor:581947,observationMonth:'2026-11',publishedOn:'2026-12-25'};
const publicationDec={price:372000,anchor:590000,observationMonth:'2026-12',publishedOn:'2027-01-25'};
const publicationJanDelayed={price:375000,anchor:600000,observationMonth:'2027-01',publishedOn:'2027-03-01'};
const bookData = (publications=[publicationOct,publicationNov], values={}) =>
  ({firstMonth:'2027-01',publications,values});

test('kurs obowiązujący 1–31 stycznia: źródło XI/25 XII, stara mapa odcięta', () => {
  const b=c.withEffectiveRates(oldReadings,bookData());
  assert.deepEqual(Object.keys(b),['2026-09','2026-10','2026-11']);
  assert.equal(oldReadings['2027-01'][1],999999);
  assert.deepEqual(c.reading(b,'2027-01',{asOf:'2027-01'}),{
    requestedMonth:'2027-01',month:'2027-01',anchor:581947,price:370809,observationMonth:'2026-11',
    publishedOn:'2026-12-25',basis:'effective',status:'known',
  });
  assert.equal(c.latestMonth(b,'2027-01'),'2027-01');
  assert.equal(c.latestMonth(b,'2026-12'),'2026-11');
  assert.equal(c.reading(b,'2027-01',{asOf:'2026-12',preview:true}).status,'future');
});

test('zapowiedź po publikacji 25 XII, przed pierwszym dniem stycznia: nie księgować', () => {
  const b=c.withEffectiveRates(oldReadings,bookData());
  const before=c.announcedRate(b,'2027-01',{asOfDate:'2026-12-24'});
  assert.equal(before.anchor,582530);
  assert.equal(before.status,'announced');
  const after=c.announcedRate(b,'2027-01',{asOfDate:'2026-12-25'});
  assert.equal(after.status,'announced');
  assert.equal(after.anchor,581947);
  assert.equal(after.observationMonth,'2026-11');
  assert.equal(after.publishedOn,'2026-12-25');
  assert.equal(c.announcedRate(b,'2027-02',{asOfDate:'2026-12-25'}).status,'future');
  assert.equal(c.announcedRate(b,'2027-01',{asOfDate:'2027-01-31'}).status,'known');
  const invoice=c.calculateInvoice(b,P,'2026-11','2027-01',{asOf:'2026-12',preview:true});
  assert.equal(invoice.talent,null);
  assert.equal(invoice.status,'future');
  assert.throws(()=>c.ledger(b,P,'2026-11',[{month:'2027-01',amount:100n}],'2027-01',{asOf:'2026-12'}),/przyszłej/);
});

test('kolejna publikacja działa dopiero od następnego miesiąca, opóźnienie przenosi ostatni kurs', () => {
  const b=c.withEffectiveRates(oldReadings,bookData([publicationNov,publicationDec,publicationJanDelayed]));
  assert.equal(c.reading(b,'2027-01',{asOf:'2027-04'}).anchor,581947);
  assert.equal(c.reading(b,'2027-02',{asOf:'2027-04'}).anchor,590000);
  // Publikacja 1 marca nie jest wcześniejsza od początku marca.
  assert.equal(c.reading(b,'2027-03',{asOf:'2027-04'}).anchor,590000);
  assert.equal(c.reading(b,'2027-04',{asOf:'2027-04'}).anchor,600000);
  assert.equal(c.announcedRate(b,'2027-02',{asOfDate:'2027-01-24'}).anchor,581947);
  assert.equal(c.announcedRate(b,'2027-02',{asOfDate:'2027-01-25'}).anchor,590000);
  assert.equal(c.announcedRate(b,'2027-03',{asOfDate:'2027-02-28'}).anchor,590000);
});

test('zamrożone miesiące mają pierwszeństwo, zapowiedź nie korzysta z przyszłego wpisu values', () => {
  const alternative={price:371000,anchor:585000,observationMonth:'2026-11',publishedOn:'2026-12-31'};
  const b=c.withEffectiveRates(oldReadings,bookData([publicationNov,alternative],{'2027-01':publicationNov}));
  // Synthetic conflicting later resolution: materialized January stays frozen.
  assert.equal(c.reading(b,'2027-01',{asOf:'2027-01'}).anchor,581947);
  assert.equal(c.reading(b,'2027-02',{asOf:'2027-02'}).anchor,585000);
  assert.equal(c.announcedRate(b,'2027-01',{asOfDate:'2026-12-31'}).anchor,585000);
  assert.equal(c.announcedRate(b,'2027-01',{asOfDate:'2026-12-30'}).anchor,581947);
  assert.throws(()=>c.withEffectiveRates(oldReadings,bookData([publicationDec],{'2027-01':publicationDec})),/data zamrożonej/);
});

test('tie-break: ten sam dzień publikacji wybiera najnowszy miesiąc obserwacji', () => {
  const sameDayOld={...publicationOct,publishedOn:'2026-12-25'};
  const b=c.withEffectiveRates(oldReadings,bookData([publicationNov,sameDayOld]));
  assert.equal(c.reading(b,'2027-01',{asOf:'2027-01'}).observationMonth,'2026-11');
  assert.throws(()=>c.withEffectiveRates(oldReadings,bookData([publicationNov,{...publicationNov,anchor:123400}])),/Sprzeczne publikacje/);
  assert.throws(()=>c.withEffectiveRates(oldReadings,bookData([{...publicationNov,publishedOn:'2026-02-31'}])),/Nieprawidłowy wpis/);
});

test('bez faktycznej publikacji nie tworzymy obowiązującego kursu z badawczej mapy', () => {
  const b=c.withEffectiveRates(oldReadings,bookData([]));
  assert.equal(c.reading(b,'2027-01',{asOf:'2027-01',preview:true}).status,'missing');
  assert.equal(c.announcedRate(b,'2027-01',{asOfDate:'2026-12-25'}).status,'missing');
  assert.equal(c.latestMonth(b,'2027-01'),'2026-11');
  assert.equal(c.reading(b,'2026-12',{asOf:'2027-01'}).status,'missing');
  const decemberPreview=c.reading(b,'2026-12',{asOf:'2027-01',preview:true});
  assert.equal(decemberPreview.basis,'historical');
  assert.equal(decemberPreview.status,'preview');
  assert.equal(decemberPreview.month,'2026-11');
  assert.equal(decemberPreview.anchor,581947);
});

test('niezmienione symulacje historyczne oraz nowa i mieszana konwencja faktury', () => {
  const b=c.withEffectiveRates(oldReadings,bookData([publicationNov,publicationDec]));
  const old=c.calculateInvoice(b,P,'2026-10','2026-11',{asOf:'2027-02'});
  assert.equal(old.talent,998999n);
  assert.equal(old.from.basis,'historical');
  assert.equal(old.to.basis,'historical');
  assert.equal(old.to.publishedOn,'2026-12-25');
  const mixed=c.calculateInvoice(b,P,'2026-11','2027-01',{asOf:'2027-02'});
  assert.equal(mixed.talent,P);
  assert.equal(mixed.from.basis,'historical');
  assert.equal(mixed.to.basis,'effective');
  const newInvoice=c.calculateInvoice(b,P,'2027-01','2027-02',{asOf:'2027-02'});
  assert.equal(newInvoice.talent,c.roundRatio(P*590000n,581947n));
  assert.equal(newInvoice.cpi,c.roundRatio(P*372000n,370809n));
  assert.equal(newInvoice.from.observationMonth,'2026-11');
  assert.equal(newInvoice.to.observationMonth,'2026-12');
});

test('ledger i archiwalna pożyczka wykorzystują wyłącznie obowiązujące kursy po I 2027', () => {
  const b=c.withEffectiveRates(oldReadings,bookData([publicationNov,publicationDec]));
  const principal=581947n; // 5819,47 PLN = 1000 TLN w styczniu
  const p={month:'2027-02',amount:295000n}; // 2950 PLN = 500 TLN, 5,90 PLN/TLN
  const l=c.ledger(b,principal,'2027-01',[p],'2027-02',{asOf:'2027-02',preview:true});
  assert.deepEqual(l.initialTLN,tln(1000n));
  assert.deepEqual(l.balanceTLN,tln(500n));
  assert.equal(l.balancePLN,295000n);
  assert.equal(l.complete,true);
  assert.equal(l.preview,null);
  assert.equal(l.rows[0].reading.publishedOn,'2027-01-25');
  assert.equal(l.valuationReading.basis,'effective');
  const a=c.archivalLoan(b,principal,'2027-01','2027-03',2,0n,{asOf:'2027-03'});
  assert.equal(a.complete,true);
  assert.deepEqual(a.rows.map(row=>row.installment),[295000n,295000n]);
  assert.equal(a.opening.basis,'effective');
  assert.equal(a.rows[0].reading.observationMonth,'2026-12');
  assert.equal(a.rows[1].reading.publishedOn,'2027-01-25');
});
