// Independent integration/regression tests against the generated site's data and
// embedded scripts. Mathematical edge cases are additionally in test_kalkulator_core.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ROOT = path.join(__dirname, '../..');
const html = fs.readFileSync(path.join(ROOT, 'kalkulator.html'), 'utf8');
function script(id, source=html) {
  const match = new RegExp(`<script\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)<\\/script>`).exec(source);
  assert.ok(match, `missing embedded script ${id}`);
  return match[1];
}
const rates = Object.fromEntries(Object.entries(JSON.parse(script('contract-rates'))).filter(([month])=>month<='2026-11')); // historical fixture, stable after later publications
const market = JSON.parse(script('contract-market-3m'));
const context = vm.createContext({});
vm.runInContext(script('contract-core'), context);
const calc = context.TalentCalc;
assert.ok(calc, 'Generated page must expose embedded arithmetic core');
const asOf = '2026-12';
function amounts(amount, start, end) {
  const {nominal,cpi,talent} = calc.calculateInvoice(rates, calc.parseAmount(amount), start, end, {asOf});
  return {nominal,cpi,talent};
}
function approx(actual, expected, tolerance=1e-8) {
  assert.ok(Math.abs(actual-expected) < tolerance, `expected ${expected}, got ${actual}`);
}

test('regresja: wbudowane skrypty są zgodne ze źródłowym core i adapterem', () => {
  for (const [id,file] of [['contract-core','kalkulator_core.js'],['contract-script','kalkulator_umowy.js']]) {
    assert.equal(script(id).trim(), fs.readFileSync(path.join(ROOT,'prototyp/src',file),'utf8').trim());
  }
  assert.ok(calc.calculateInvoice);
  assert.ok(calc.ledger);
  for (const id of ['contract-invoice-panel','contract-archive-panel','contract-ledger-panel']) {
    assert.ok(html.includes(`id="${id}"`));
  }
  for (const id of ['contract-issued','contract-paid','contract-disbursed','contract-archive-end','ledger-start','ledger-valuation','ledger-payment-month']) {
    const field = new RegExp(`<fieldset[^>]*id="${id}"[\\s\\S]*?<\\/fieldset>`).exec(html)?.[0];
    assert.ok(field, id);
    assert.equal((field.match(/<select\b/g)||[]).length,2, id);
    assert.match(field,/data-today/,id);
  }
});

test('faktura: dane historyczne, ten sam miesiąc i najnowsza potwierdzona kotwica', () => {
  assert.deepEqual(amounts('100000','2021-12','2022-12'),{nominal:10000000n,cpi:11681492n,talent:11427561n});
  assert.deepEqual(amounts('1 234,56','2022-02','2022-02'),{nominal:123456n,cpi:123456n,talent:123456n});
  assert.equal(amounts('10000','2026-10','2026-11').talent,998999n);
  assert.equal(amounts('100000','2021-12','2023-12').talent,12509245n);
  assert.equal(calc.bondValue(market,10000000n,'2021-12','2023-12').total,11454789n);
});

test('wariant obligacji: ACT/365 od końca miesiąca, rok przestępny, brak stopy', () => {
  const example = {'2024-01':400,'2024-02':600};
  // 31 I → 29 II: 1 dzień stycznia (5%) + 28 dni lutego (7%).
  const model=calc.bondValue(example,3650000n,'2024-01','2024-02');
  assert.equal(model.days,29);
  assert.equal(model.interest,20100n);
  assert.equal(model.total,3670100n);
  approx(model.annualRate,201/29);
  assert.equal(calc.bondValue(example,3650000n,'2024-02','2024-03').missing,'2024-03');
  assert.equal(calc.bondValue({},3650000n,'2024-02','2024-02').total,3650000n);
});

test('10 rat rocznych i 40 kwartalnych zachowują daty i stare porównanie stałe', () => {
  let a = calc.archivalLoan(rates,5000000n,'2016-10','2026-10',10,1000n,{asOf});
  assert.equal(a.complete,true);
  assert.equal(a.months.length,10);
  assert.equal(a.months[0],'2017-10');
  assert.equal(a.months.at(-1),'2026-10');
  assert.equal(a.fixedRows.at(-1).balance,0n);
  for (const row of a.rows.slice(0,-1)) {
    assert.equal(row.installment,(2n*500000n*BigInt(rates[row.month][1])+BigInt(rates['2016-10'][1]))/(2n*BigInt(rates['2016-10'][1])));
  }
  a=calc.archivalLoan(rates,5000000n,'2016-10','2026-10',40,1000n,{asOf});
  assert.equal(a.months.length,40);
  assert.equal(a.months[0],'2017-01');
  assert.equal(a.fixedRows[0].interest,125000n);
  assert.equal(a.fixedRows[0].installment,199181n);
  assert.equal(a.fixedRows[0].balance,4925819n);
  assert.equal(a.fixedRows[1].interest,123145n);
  assert.ok(a.fixedRows.slice(0,-1).every(row=>row.installment===a.fixedRows[0].installment));
  assert.equal(a.fixedRows.at(-1).balance,0n);
  assert.equal(a.fixedTotal,7967250n);
});

test('niestandardowe terminy i grosze: siedem rat przez 120 miesięcy', () => {
  const result=calc.archivalLoan(rates,12341n,'2016-02','2026-02',7,0n,{asOf});
  assert.equal(Array.from(result.months).join(','),'2017-08,2019-01,2020-06,2021-11,2023-04,2024-09,2026-02');
  assert.equal(result.fixedTotal,12341n);
  assert.equal(result.fixedRows.at(-1).balance,0n);
  assert.ok(result.fixedRows.every(row=>row.interest===0n));
  assert.equal(result.fixedIRR,0);
  assert.throws(()=>calc.scheduleMonths('2024-02','2025-02',13));
});

test('luka pośrodku i brak końcowej kotwicy nie tworzą IRR TLN ani końcowej sumy', () => {
  const gap = {...rates}; delete gap['2022-10'];
  const a=calc.archivalLoan(gap,5000000n,'2016-10','2026-10',10,1000n,{asOf});
  assert.equal(a.rows[5].status,'missing');
  assert.equal(a.complete,false);
  assert.equal(a.talentIRR,null);
  assert.equal(a.talentTotal,null);
  assert.equal(a.difference,null);
  assert.equal(a.talentKnownTotal,a.rows.reduce((sum,r)=>sum+(r.installment??0n),0n));
  const b=calc.archivalLoan(rates,1000000n,'2016-12','2026-12',10,1000n,{asOf});
  assert.equal(b.knownCount,9);
  assert.equal(b.rows.at(-1).status,'missing');
  assert.equal(b.talentIRR,null);
  const future=calc.archivalLoan(rates,1000000n,'2026-10','2027-01',3,1000n,{asOf});
  assert.equal(future.rows.at(-1).status,'future');
  assert.equal(future.complete,false);
});

test('dokładny niezależny benchmark nieregularnej pożyczki i rocznej IRR',()=>{
  const r=calc.fixedLoanSchedule(1000000n,1200n,'2026-01',['2026-04','2026-06']);
  assert.equal(r[0].installment,520099n);assert.equal(r[0].interest,30000n);assert.equal(r[0].balance,509901n);
  assert.equal(r[1].installment,520099n);assert.equal(r[1].interest,10198n);assert.equal(r[1].balance,0n);
  approx(calc.effectiveAnnualRate(1000000n,'2026-01',r),0.1256708983196636);
  for (const [amount,rate] of [[11000n,.1],[10000n,0],[9000n,-.1]]) {
    approx(calc.effectiveAnnualRate(10000n,'2025-11',[{month:'2026-11',installment:amount}]),rate);
  }
});

test('precyzja i odrzucanie niepoprawnych kwot; brak/start i przyszłe odczyty',()=>{
  assert.equal(calc.parseAmount('1\u202f042,50'),104250n);
  assert.equal(calc.parseAmount('1042.5'),104250n);
  assert.equal(calc.parseAmount('9 007 199 254 740 993,01'),900719925474099301n);
  assert.equal(calc.parseRate('7,25'),725n);
  for(const s of ['0','-1','12 34,00','100.001','1e3','']) assert.throws(()=>calc.parseAmount(s));
  assert.throws(()=>calc.parseRate('-5'));
  assert.throws(()=>calc.calculateInvoice(rates,10000n,'2022-02','2022-01',{asOf}));
  assert.throws(()=>calc.calculateInvoice(rates,10000n,'2022-02','2022-02-29',{asOf}));
  assert.equal(calc.calculateInvoice(rates,10000n,'1995-12','2026-11',{asOf}).status,'missing');
  assert.equal(calc.calculateInvoice(rates,10000n,'2026-11','2027-01',{asOf}).status,'future');
  const missingStart=calc.ledger(rates,10000n,'2026-12',[],'2026-12',{asOf,preview:true});
  assert.equal(missingStart.initialTLN,null);
  assert.equal(missingStart.complete,false);
  assert.equal(missingStart.balancePLN,null);
  const rounding=calc.calculateInvoice({'2024-01':[8,8],'2024-02':[10,6]},2n,'2024-01','2024-02',{asOf});
  assert.equal(rounding.cpi,3n);assert.equal(rounding.talent,2n);
});

test('obowiązujące kursy: styczniowy kurs znany, publikacje późniejsze bez zmiany historii',()=>{
  const register=JSON.parse(script('talent-effective-data'));
  const actual=calc.withEffectiveRates(rates,register);
  const first=calc.reading(actual,'2027-01',{asOf:'2027-01'});
  assert.equal(first.status,'known');assert.equal(first.basis,'effective');
  assert.equal(first.anchor,581947);assert.equal(first.price,370809);
  assert.equal(first.observationMonth,'2026-11');assert.equal(first.publishedOn,'2026-12-25');
  assert.equal(calc.announcedRate(actual,'2027-01',{asOfDate:'2026-12-24'}).anchor,582530);
  const before=calc.announcedRate(actual,'2027-01',{asOfDate:'2026-12-25'});
  assert.equal(before.anchor,581947);assert.equal(before.status,'announced');
  assert.equal(calc.reading(actual,'2027-01',{asOf:'2026-12',preview:true}).status,'future');
  assert.equal(calc.calculateInvoice(actual,1000000n,'2026-10','2026-11',{asOf:'2027-01'}).talent,998999n);
  const nov=register.publications.find(r=>r.observationMonth==='2026-11');
  const dec={...nov,anchor:600000,price:380000,observationMonth:'2026-12',publishedOn:'2027-01-25'};
  const jan={...nov,anchor:620000,price:390000,observationMonth:'2027-01',publishedOn:'2027-02-01'};
  const synthetic={firstMonth:'2027-01',publications:[nov,dec,jan],values:{'2027-01':register.values['2027-01']??{anchor:581947,price:370809,observationMonth:'2026-11',publishedOn:'2026-12-25'}}};
  const book=calc.withEffectiveRates(rates,synthetic);
  for(const date of ['2027-01','2027-02','2027-03']) {
    assert.equal(calc.reading(book,'2027-01',{asOf:date}).anchor,581947);
  }
  assert.equal(calc.reading(book,'2027-02',{asOf:'2027-02'}).anchor,600000);
  assert.equal(calc.reading(book,'2027-03',{asOf:'2027-03'}).anchor,620000);
  const invoice=calc.calculateInvoice(book,1000000n,'2027-01','2027-02',{asOf:'2027-02'});
  assert.equal(invoice.talent,1031022n);assert.equal(invoice.cpi,1024786n);
  const bridge=calc.calculateInvoice(book,1000000n,'2026-11','2027-01',{asOf:'2027-01'});
  assert.equal(bridge.talent,1000000n);assert.equal(bridge.from.basis,'historical');assert.equal(bridge.to.basis,'effective');
  const ledger=calc.ledger(book,1000000n,'2027-01',[{month:'2027-01',amount:100000n}],'2027-02',{asOf:'2027-02'});
  assert.equal(ledger.complete,true);assert.equal(ledger.pendingCount,0);assert.equal(ledger.balancePLN,927920n);
  const onLastDay=calc.withEffectiveRates(rates,{firstMonth:'2027-01',publications:[nov,{...dec,publishedOn:'2027-01-31'}],values:synthetic.values});
  assert.equal(calc.reading(onLastDay,'2027-02',{asOf:'2027-02'}).anchor,600000);
  // Delayed publication ON the first day misses this month's cutoff.
  const late=calc.withEffectiveRates(rates,{firstMonth:'2027-01',publications:[nov,{...dec,publishedOn:'2027-02-01'}],values:synthetic.values});
  assert.equal(calc.reading(late,'2027-02',{asOf:'2027-02'}).anchor,581947);
  assert.equal(calc.reading(late,'2027-03',{asOf:'2027-03'}).anchor,600000);
  assert.equal(calc.reading(late,'2027-04',{asOf:'2027-04'}).anchor,600000); // no new publication
});

// Optional real-browser test, using a local Playwright installation supplied by
// the reviewer. CI's ordinary node --test run need not install browsers.
const playwrightPath=process.env.TALENT_QA_PLAYWRIGHT_MODULE;
test('headless: actual homepage and three calculator panels (no external requests)', {skip:!playwrightPath, timeout:90000}, async()=>{
  const {chromium}=require(playwrightPath);
  const http=require('node:http');
  const synthetic={'2026-08':[400000,400000],'2026-09':[500000,500000],'2026-10':[600000,600000],'2026-11':[700000,700000]};
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!/^[-a-zA-Z0-9_]+\.html$/.test(name)){res.writeHead(404);res.end();return;}
    let body;
    try{body=fs.readFileSync(path.join(ROOT,name),'utf8')}catch(e){res.writeHead(404);res.end();return;}
    if(url.searchParams.get('qa')==='fixture')body=body.replace(script('contract-rates',body),JSON.stringify(synthetic));
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true,args:['--disable-background-networking']});
    const context=await browser.newContext({timezoneId:'America/New_York',viewport:{width:1280,height:850},colorScheme:'dark'});
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await context.addInitScript(()=>{
      const RealDate=Date; const fixed='2026-12-27T12:00:00Z';
      globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[fixed]));}static now(){return new RealDate(fixed).getTime();}};
    });
    const page=await context.newPage();
    let errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base);
    assert.equal(await page.title().then(Boolean),true);
    assert.equal(await page.locator('html').getAttribute('data-theme'),'sepia');
    assert.equal(await page.locator('.theme-btn.active').getAttribute('data-theme-btn'),'sepia');
    assert.equal(await page.evaluate(()=>localStorage.getItem('tln-theme')),null);
    assert.equal(await page.locator('#mvalue').innerText(),'581,95');
    assert.deepEqual(await page.locator('#calcDate select').evaluateAll(fields=>fields.map(f=>f.value)),['2026','11']);
    assert.equal(await page.locator('#calcFrom').inputValue(),'PLN');
    assert.equal(await page.locator('#calcOut').innerText(),'171,84');
    assert.equal(await page.locator('#calcUnit').innerText(),'TLN');
    await page.locator('#calcFrom').selectOption('TLN');await page.locator('#calcAmt').fill('1');
    assert.equal(await page.locator('#calcOut').innerText(),'5,82');
    assert.equal(await page.locator('#calcUnit').innerText(),'PLN');
    assert.match(await page.locator('#calcNote').innerText(),/25\.12\.2026|2026-12-25/);
    await page.locator('#calcDate [data-today]').click();
    assert.deepEqual(await page.locator('#calcDate select').evaluateAll(fields=>fields.map(f=>f.value)),['2026','12']);
    assert.match(await page.locator('#calcNote').innerText(),/(?:2026-12|grudzień 2026).*Podgląd.*(?:2026-11|listopad 2026)/i);
    assert.equal(await page.locator('#calcOut').innerText(),'5,82');
    await page.getByRole('link',{name:'Czytaj dalej',exact:true}).click();
    assert.ok(page.url().endsWith('jak-dziala.html'));
    assert.equal(await page.locator('html').getAttribute('data-theme'),'sepia');
    await page.locator('[data-theme-btn="light"]').click();
    await page.goto(base+'kalkulator.html#pozyczka');
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.locator('[data-theme-btn="dark"]').click();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.locator('[data-theme-btn="sepia"]').click();
    assert.equal(await page.locator('#tab-archive').getAttribute('aria-selected'),'true');
    async function choose(id,m){const [y,p]=m.split('-');const field=page.locator('#'+id+' select');await field.nth(0).selectOption(y);await field.nth(1).selectOption(p);}
    const txt=id=>page.locator('#'+id).innerText();
    const click=id=>page.locator('#'+id).click();
    const money=(text,expected)=>assert.ok(text.replace(/\s/g,'').includes(expected),`expected ${expected}, found ${text}`);
    async function today(id){await page.locator('#'+id+' [data-today]').click();assert.deepEqual(await page.locator('#'+id+' select').evaluateAll(fields=>fields.map(f=>f.value)),['2026','12'],id);}
    await click('tab-invoice');await today('contract-issued');await choose('contract-issued','2026-10');await choose('contract-paid','2026-11');
    await page.locator('#contract-invoice-amount').fill('10000');await click('contract-calculate');
    money(await txt('contract-talent'),'9989,99');
    await page.locator('#invoice-proof summary').click();
    money(await txt('invoice-proof-tln'),'5,81947÷5,8253≈9989,99');
    money(await txt('invoice-proof-cpi'),'370,809÷371,552');
    await page.locator('#invoice-proof summary').click();
    await page.locator('#contract-paid [data-today]').click();
    assert.deepEqual(await page.locator('#contract-paid select').evaluateAll(fields=>fields.map(f=>f.value)),['2026','12']);
    await click('contract-calculate');
    assert.match((await txt('contract-invoice-meta'))+' '+(await txt('contract-talent-readings'))+' '+(await txt('contract-status')), /2026-12|grud/i);
    await click('invoice-latest');
    assert.match((await txt('contract-invoice-meta'))+' '+(await txt('contract-talent-readings')), /2026-11|listopad/i);
    await click('tab-archive');await today('contract-disbursed');await today('contract-archive-end');await choose('contract-disbursed','2026-06');await choose('contract-archive-end','2026-11');
    await page.locator('#contract-archive-amount').fill('10000');await page.locator('#contract-loan-count').fill('2');await page.locator('#contract-loan-rate').fill('12');
    await click('contract-archive-calculate');
    assert.equal(await page.locator('#contract-loan-rows tr').count(),2);
    money(await txt('contract-fixed-amount'),'10401,98');
    assert.match(await txt('contract-fixed-irr'), /12,57/);
    await choose('contract-archive-end','2026-12');await click('contract-archive-calculate');
    assert.match((await txt('contract-loan-total-label'))+' '+(await txt('contract-archive-meta'))+' '+(await txt('contract-talent-irr')), /niepełn|Brak|—/i);
    assert.match(await txt('contract-talent-irr'),/—|brak|niepełn|nie można|niedostęp/i);
    // Synthetic local fixture exercises exact, independently calculated ledger values.
    await page.goto(base+'kalkulator.html?qa=fixture#rozliczenie-pozyczki');
    assert.equal(await page.locator('#tab-ledger').getAttribute('aria-selected'),'true');
    await today('ledger-start');await today('ledger-valuation');await today('ledger-payment-month');
    await page.locator('#ledger-principal').fill('10000');await choose('ledger-start','2026-08');
    await choose('ledger-payment-month','2026-09');await page.locator('#ledger-payment-amount').fill('3000');await click('ledger-save');
    await choose('ledger-payment-month','2026-10');await page.locator('#ledger-payment-amount').fill('2400');await click('ledger-save');
    await choose('ledger-valuation','2026-11');await click('contract-ledger-calculate');
    money(await txt('ledger-summary'),'10500,00');money(await txt('ledger-summary'),'5400,00');money(await txt('ledger-summary'),'15900,00');
    await choose('ledger-payment-month','2026-11');await page.locator('#ledger-payment-amount').fill('3500');
    assert.equal(await page.locator('#ledger-rows tr').count(),2);
    const preview=await txt('ledger-preview');money(preview,'10500,00');money(preview,'7000,00');money(preview,'15900,00');assert.match(preview,/500,00/);
    await click('ledger-save');assert.equal(await page.locator('#ledger-rows tr').count(),3);
    money(await txt('ledger-summary'),'7000,00');money(await txt('ledger-summary'),'8900,00');money(await txt('ledger-summary'),'15900,00');
    // Edit saved history without creating a fourth row, then restore it.
    await page.locator('#ledger-rows tr').last().getByRole('button',{name:/Edytuj/}).click();
    await page.locator('#ledger-payment-amount').fill('2800');await click('ledger-save');
    assert.equal(await page.locator('#ledger-rows tr').count(),3);money(await txt('ledger-summary'),'7700,00');
    await page.locator('#ledger-rows tr').last().getByRole('button',{name:/Edytuj/}).click();
    await page.locator('#ledger-payment-amount').fill('3500');await click('ledger-save');
    money(await txt('ledger-summary'),'7000,00');
    // Full settlement helper must not write history until explicit save.
    await choose('ledger-payment-month','2026-11');await click('ledger-full');
    assert.equal(await page.locator('#ledger-payment-amount').inputValue(),'7000,00');
    assert.equal(await page.locator('#ledger-rows tr').count(),3);money(await txt('ledger-preview'),'15900,00');
    await click('ledger-save');assert.equal(await page.locator('#ledger-rows tr').count(),4);money(await txt('ledger-summary'),'15900,00');
    assert.match(await txt('ledger-summary'),/0,0000 TLN/);
    await page.locator('#ledger-rows tr').last().getByRole('button',{name:/Usuń/}).click();
    money(await txt('ledger-summary'),'7000,00');
    // Overpayment in same month has separate excess and no negative balance.
    await choose('ledger-payment-month','2026-11');await page.locator('#ledger-payment-amount').fill('8000');
    money(await txt('ledger-preview'),'1000,00');await click('ledger-save');
    assert.equal(await page.locator('#ledger-rows tr').count(),4);assert.match(await txt('ledger-rows'),/nadwyżka/i);money(await txt('ledger-summary'),'16900,00');
    await page.locator('#ledger-rows tr').last().getByRole('button',{name:/Usuń/}).click();
    assert.equal(await page.locator('#ledger-rows tr').count(),3);money(await txt('ledger-summary'),'7000,00');
    await choose('ledger-payment-month','2026-12');await page.locator('#ledger-payment-amount').fill('1000');
    assert.match(await txt('ledger-preview'),/pogląd|szacunk|przybliż/i);
    await click('ledger-save');assert.equal(await page.locator('#ledger-rows tr').count(),4);
    assert.match(await txt('ledger-rows'),/Brak historycznego odczytu/i);
    assert.match(await txt('ledger-summary'),/nierozliczone|Saldo ostateczne nie jest dostępne/i);
    // Missing opening observation => no definitive principal in TLN, even without payments.
    await page.goto(base+'kalkulator.html?qa=fixture#rozliczenie-pozyczki');await page.reload();
    await page.locator('#ledger-principal').fill('10000');await today('ledger-start');
    assert.match(await txt('ledger-summary'),/Brak odczytu za miesiąc wypłaty/i);
    await page.locator('#ledger-payment-amount').fill('100');await click('ledger-save');
    assert.match(await txt('ledger-rows'),/Brak historycznego odczytu/i);assert.match(await txt('ledger-summary'),/Saldo ostateczne nie jest dostępne/i);
    await page.setViewportSize({width:390,height:844});
    const metrics=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(metrics.scroll<=metrics.w+1,`mobile ledger overflow ${JSON.stringify(metrics)}`);
    for (const id of ['tab-archive','tab-invoice']) {
      await click(id);const m=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
      assert.ok(m.scroll<=m.w+1,`mobile ${id} overflow ${JSON.stringify(m)}`);
    }
    await page.locator('#tab-invoice').press('ArrowRight');assert.equal(await page.locator('#tab-archive').getAttribute('aria-selected'),'true');
    await page.goto(base);const mh=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(mh.scroll<=mh.w+1,`mobile homepage overflow ${JSON.stringify(mh)}`);
    assert.deepEqual(errors,[]);
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});

test('headless: przejście granicy stycznia i późna publikacja nie zmieniają kursu miesiąca', {skip:!playwrightPath,timeout:90000}, async()=>{
  const {chromium}=require(playwrightPath);
  const http=require('node:http');
  const register=JSON.parse(script('talent-effective-data'));
  const nov=register.publications.find(r=>r.observationMonth==='2026-11');
  const dec={...nov,anchor:600000,price:380000,observationMonth:'2026-12',publishedOn:'2027-01-25'};
  const jan={...nov,anchor:620000,price:390000,observationMonth:'2027-01',publishedOn:'2027-02-01'};
  const common={firstMonth:'2027-01',values:{'2027-01':register.values['2027-01']??{anchor:581947,price:370809,observationMonth:'2026-11',publishedOn:'2026-12-25'}}};
  const fixtures={effective:{...common,publications:[nov,dec,jan]},late:{...common,publications:[nov,{...dec,publishedOn:'2027-02-01'}]}};
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1'); const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!/^[-a-zA-Z0-9_]+\.html$/.test(name)){res.writeHead(404);res.end();return;}
    let body;try{body=fs.readFileSync(path.join(ROOT,name),'utf8')}catch(e){res.writeHead(404);res.end();return;}
    const fixture=fixtures[url.searchParams.get('qa')];
    if(fixture&&body.includes('id="talent-effective-data"'))body=body.replace(script('talent-effective-data',body),JSON.stringify(fixture));
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true,args:['--disable-background-networking']});
    const context=await browser.newContext({timezoneId:'America/New_York',viewport:{width:1280,height:850},colorScheme:'dark'});
    await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    await context.addInitScript(()=>{
      const RealDate=Date; const fixed=new URLSearchParams(location.search).get('at')||'2026-12-27T12:00:00Z';
      globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[fixed]));}static now(){return new RealDate(fixed).getTime();}};
    });
    const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const txt=id=>p.locator('#'+id).innerText();const click=id=>p.locator('#'+id).click();
    const money=(text,expected)=>assert.ok(text.replace(/\s/g,'').includes(expected),`expected ${expected}, found ${text}`);
    const open=(name,at,fixture='effective',hash='')=>p.goto(base+name+'?qa='+fixture+'&at='+encodeURIComponent(at)+hash);
    async function choose(id,m){const [y,part]=m.split('-');const field=p.locator('#'+id+' select');await field.nth(0).selectOption(y);await field.nth(1).selectOption(part);}
    async function today(id,m){await p.locator('#'+id+' [data-today]').click();assert.deepEqual(await p.locator('#'+id+' select').evaluateAll(fields=>fields.map(f=>f.value)),m.split('-'));}
    async function home(at,period,expected,fixture='effective'){
      await open('index.html',at,fixture);await today('calcDate',period);
      await p.locator('#calcFrom').selectOption('TLN');await p.locator('#calcAmt').fill('100000');
      money(await txt('rateToday'),String(Number(expected.replace(',','.'))/100000).replace('.',','));
      money(await txt('calcOut'),expected);assert.equal(await txt('calcUnit'),'PLN');assert.match(await txt('calcNote'),/odczyt|publikac/i);
      assert.doesNotMatch(await txt('calcNote'),/oczekujemy|poglądowy/i);
    }
    await open('index.html','2026-12-25T19:00:00Z');
    assert.equal(await p.locator('.effective-quotes').count(),0);
    assert.equal(await p.locator('#zastosowania h3').innerText(),'Zastosowania');
    assert.equal(await p.locator('#zastosowania a[href="pozyczka_w_talentach.html"]').count(),1);
    assert.equal(await p.locator('#waloryzacja a[href="pozyczka_w_talentach.html"]').count(),0);
    assert.match(await p.locator('#zastosowania p').innerText(),/^Talent można wykorzystać tam, gdzie ustalamy wartość zobowiązania dziś, a rozliczamy je po pewnym czasie\.$/);
    // Before January, January may be announced but not chosen as a payment period.
    assert.ok(!(await p.locator('#calcDate select').nth(0).locator('option').allTextContents()).some(y=>y==='2027'));
    await home('2026-12-31T23:00:00Z','2027-01','581947,00');
    await home('2027-01-25T22:00:00Z','2027-01','581947,00');
    await home('2027-01-31T22:59:59Z','2027-01','581947,00');
    await home('2027-01-31T23:00:00Z','2027-02','600000,00');
    await home('2027-02-28T23:00:00Z','2027-03','620000,00');
    // Under an alternative chronology, Dec is published ON 1 Feb: both Jan and February retain November.
    await home('2027-02-01T10:00:00Z','2027-02','581947,00','late');
    await home('2027-03-01T10:00:00Z','2027-03','600000,00','late');
    await home('2027-04-01T10:00:00Z','2027-04','600000,00','late');
    await open('kalkulator.html','2027-02-01T10:00:00Z','effective','#faktura');
    await p.locator('#contract-invoice-amount').fill('10000');await choose('contract-issued','2027-01');await choose('contract-paid','2027-02');
    await click('contract-calculate');money(await txt('contract-talent'),'10310,22');money(await txt('contract-cpi'),'10247,86');
    assert.match((await txt('contract-invoice-meta'))+' '+(await txt('contract-talent-readings')),/kurs|obowiąz/i);
    // Same underlying November anchor, two different time regimes.
    await choose('contract-issued','2026-11');await choose('contract-paid','2027-01');await click('contract-calculate');
    money(await txt('contract-talent'),'10000,00');
    assert.match((await txt('contract-invoice-meta'))+' '+(await txt('contract-talent-readings')),/rekonstruk|historycz/i);
    await click('tab-archive');await choose('contract-disbursed','2027-01');await choose('contract-archive-end','2027-02');
    await p.locator('#contract-archive-amount').fill('10000');await p.locator('#contract-loan-count').fill('1');await p.locator('#contract-loan-rate').fill('0');
    await click('contract-archive-calculate');money(await txt('contract-loan-amount'),'10310,22');assert.doesNotMatch(await txt('contract-archive-meta'),/niepełna/i);
    await click('tab-ledger');await p.locator('#ledger-principal').fill('10000');await choose('ledger-start','2027-01');await choose('ledger-payment-month','2027-01');
    await p.locator('#ledger-payment-amount').fill('1000');money(await txt('ledger-preview'),'9000,00');assert.doesNotMatch(await txt('ledger-preview'),/oczekujemy na odczyt/i);
    await click('ledger-save');await choose('ledger-valuation','2027-02');
    money(await txt('ledger-summary'),'9279,20');assert.equal(await p.locator('#ledger-rows tr').count(),1);
    assert.doesNotMatch(await txt('ledger-rows'),/oczekuje|nierozliczona|Brak udokumentowanego kursu/i);
    assert.deepEqual(errors,[]);
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});

test('headless: published research and methodology render native MathML offline on mobile', {skip:!playwrightPath,timeout:90000}, async()=>{
  const {chromium}=require(playwrightPath);
  const {pathToFileURL}=require('node:url');
  const browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true,args:['--disable-background-networking']});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},offline:true,colorScheme:'light'});
    const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const documents=['specyfikacja','whitepaper','regula_publikacyjna','dla_agenta','tip','wyniki_finansowania','wyniki_test_stulecia_usa','wyniki_kruche_gospodarki','wyniki_talent_dwustronny'];
    const withEquations=new Set(['specyfikacja','whitepaper','regula_publikacyjna','dla_agenta','wyniki_test_stulecia_usa','wyniki_kruche_gospodarki','wyniki_talent_dwustronny']);
    for(const name of documents){
      await p.goto(pathToFileURL(path.join(ROOT,name+'.html')).href);
      assert.equal(await p.locator('html').getAttribute('data-theme'),'sepia',name);
      const stats=await p.evaluate(()=>({
        equations:document.querySelectorAll('math[display="block"]').length,
        correctNamespace:[...document.querySelectorAll('math')].every(e=>e.namespaceURI==='http://www.w3.org/1998/Math/MathML'),
        visible:[...document.querySelectorAll('math[display="block"]')].every(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0),
        viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth
      }));
      assert.ok(stats.correctNamespace&&stats.visible,name);
      if(withEquations.has(name))assert.ok(stats.equations>0,name);
      assert.ok(stats.scroll<=stats.viewport+1,name+' mobile overflow');
    }
    await p.goto(pathToFileURL(path.join(ROOT,'whitepaper.html')).href);
    assert.equal(await p.locator('a[href="wyscig_kandydatow.html"]').count(),0);
    await p.goto(pathToFileURL(path.join(ROOT,'specyfikacja.html')).href);
    assert.ok(await p.locator('math msqrt').count()>0);
    assert.ok(await p.locator('math mfrac').count()>0);
    assert.ok(await p.locator('math msub').count()>0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('headless: przykład, źródła, pełne okna wykresu i telefon bez dostępu do sieci', {skip:!playwrightPath,timeout:60000}, async()=>{
  const {chromium}=require(playwrightPath);
  const {pathToFileURL}=require('node:url');
  const browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},offline:true,locale:'pl-PL'});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    const visit=name=>p.goto(pathToFileURL(path.join(ROOT,name+'.html')).href);
    await visit('index');
    const sample=p.locator('.illustration tbody strong').last();
    assert.equal((await sample.innerText()).replace(/\s/g,''),'10449,88zł');
    assert.ok((await sample.boundingBox()).y<810);
    await p.locator('.illustration summary').click();
    assert.ok(await p.locator('a[href="whitepaper.html#srednia"]').isVisible());
    await p.locator('#rateDetails summary').click();
    assert.match(await p.locator('#rateEquation').innerText(),/÷ 100/);
    const course=await p.locator('#rateToday').innerText();
    for(const [key,n] of [['1R',12],['5L',60],['10L',120]]){
      await p.locator('[data-period="'+key+'"]').click();
      assert.equal(await p.locator('#pointMonth').getAttribute('max'),String(n));
      assert.equal((await p.locator('#mchart polyline').getAttribute('points')).split(' ').length,n+1);
      const actual=await p.locator('#mchange').innerText();
      if(actual.endsWith('11.2026')&&key==='1R')assert.equal(actual,'+2,7% · 11.2025 – 11.2026');
    }
    await p.locator('#pointMonth').press('Home');
    const first=await p.locator('#pointValue').innerText();
    await p.locator('[data-series="PLN"]').click();
    assert.ok((await p.locator('#pointValue').innerText()).startsWith(first.slice(0,7)));
    assert.equal(await p.locator('#rateToday').innerText(),course);
    await p.locator('.menu-button').click();
    await p.locator('nav a[href="kalkulator.html"]').click();
    assert.ok((await p.locator('#contract-invoice-amount').boundingBox()).y<700);
    await p.setViewportSize({width:320,height:680});
    for(const name of ['wyniki_test_stulecia_usa','wyscig_kandydatow','wyniki_finansowania','index']){
      await visit(name);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});

test('headless: dwa salda rodziny i historyczne porównanie oszczędności offline', {skip:!playwrightPath,timeout:60000},async()=>{
  const {chromium}=require(playwrightPath);
  const {pathToFileURL}=require('node:url');
  const browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},offline:true,locale:'pl-PL'});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.join(ROOT,'index.html')).href);
    const number=async id=>Number((await p.locator('#'+id).innerText()).replace(/[\s\u00a0]|zł|TLN/g,'').replace(',','.'));
    const split=p.locator('#family-split');
    async function check(brother){
      const mother=2000-brother;
      for(const [name,count,opening] of [['mother',mother,12000],['brother',brother,8000]]){
        assert.equal(await number(name+'-paid'),count);
        assert.equal(await number(name+'-left'),opening-count);
        assert.equal(Math.round(await number(name+'-value')*100),(opening-count)*520);
        assert.equal(Math.round(await number(name+'-pln')*100),count*520);
      }
    }
    await check(2000);
    await p.getByRole('button',{name:'Po połowie'}).click();
    await check(1000);
    await split.press('ArrowLeft');
    await check(999);
    assert.equal(await p.locator('[data-share][aria-pressed="true"]').count(),0);
    await p.getByRole('button',{name:'Całość mamie'}).click();
    await check(0);
    await split.press('End');
    await check(2000);
    await p.locator('#rodzina a[href="mieszkanie-z-pomoca-rodziny.html"]').click();
    assert.match(p.url(),/mieszkanie-z-pomoca-rodziny\.html$/);
    assert.deepEqual((await p.locator('tbody tr:last-child td').allInnerTexts()).slice(-2).map(t=>t.replace(/\s/g,'')),['0TLN','0TLN']);
    await p.locator('a[href="pozyczanie-i-oszczedzanie.html"]').click();
    const select=p.locator('#savings-period');
    assert.equal(await select.locator('option').count(),13);
    const records=JSON.parse(await p.locator('#savings-data').textContent());
    assert.equal(await select.inputValue(),'2016');
    assert.equal(await number('savings-tln'),18885.64);
    assert.equal(await number('savings-edo'),18527);
    for(const [year,row] of Object.entries(records)){
      await select.selectOption(year);
      for(const [id,k] of [['tln','TLN'],['edo','EDO'],['cpi','CPI_GUS']])
        assert.equal(Math.round(await number('savings-'+id)*100),Math.round(row[k]*100));
    }
    await select.selectOption('2004');
    const amount=p.locator('#savings-amount');
    await amount.fill('20000');
    assert.equal(await number('savings-tln'),28908.19);
    assert.equal(await number('savings-edo'),36816);
    assert.match(await p.locator('#savings-difference').innerText(),/mniej/);
    for(const invalid of ['','-100','99','122.5','101','0','1000000100']){
      await amount.fill(invalid);
      assert.equal(await p.locator('#savings-result').isVisible(),false);
      assert.equal(await amount.getAttribute('aria-invalid'),'true');
    }
    await amount.fill('100');
    assert.equal(await number('savings-edo'),184.08);
    assert.equal(await amount.getAttribute('aria-invalid'),'false');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
