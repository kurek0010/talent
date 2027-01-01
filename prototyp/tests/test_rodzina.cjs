const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const C=require('../src/kalkulator_core.js');
const F=require('../src/rodzina_core.js');
const root=path.join(__dirname,'../..');
const loan=(id,lender,borrower,month,amount,note='')=>({kind:'loan',id,lender,borrower,month,amount,note});
const payment=(id,loanId,month,amount)=>({kind:'payment',id,loanId,month,amount});
const A='2025-01',B='2025-02',D='2025-04',E='2025-05';
const fixture={first:A,asOf:E,rates:{[A]:[102300,500000],[B]:[102500,520000],[D]:[101800,510000],[E]:[104000,550000]}};
const sample=[loan(1,'Mama','Ola',A,'60000'),loan(2,'Brat','Ola',A,'40000'),payment(3,2,B,'10400')];
const tln=t=>C.formatTLN(t,4).replace(/\s/g,'');
const read=(entries,opts)=>F.report(entries,fixture,opts);
const person=(report,name)=>report.people.find(p=>p.name===name);
const dues=p=>[p.payable.cents,p.receivable.cents];

function assertTwoSides(report) {
  for(const key of ['payable','receivable']){
    const balances=report.people.map(p=>p[key]);
    assert.equal(balances.reduce((sum,b)=>sum+b.cents,0n),report.total.cents);
    const sum=balances.reduce((s,{tln:t})=>({n:s.n*t.d+t.n*s.d,d:s.d*t.d}),{n:0n,d:1n});
    assert.equal(sum.n*report.total.tln.d,report.total.tln.n*sum.d);
  }
}

test('rodzina: każdy wariant suwaka zachowuje łączną wpłatę i nie przenosi salda',()=>{
  for(let i=0;i<=2000;i++){
    const r=F.report(F.example(i),F.demo,{strict:true});
    assert.equal(r.total.cents,9360000n);
    assert.equal(tln(r.loans[0].tln),(10000+i)+',0000');
    assert.equal(tln(r.loans[1].tln),(8000-i)+',0000');
    assert.equal(r.movements.filter(m=>m.kind==='payment').reduce((s,p)=>s+C.parseAmount(p.amount),0n),1040000n);
  }
  const whole=F.report(F.example(2000,true),F.demo,{strict:true});
  assert.equal(whole.loans[0].settled,true);
  assert.equal(whole.loans[1].settled,true);
  assert.equal(whole.total.cents,0n);
  assert.deepEqual(whole.loans.map(l=>l.payments.reduce((s,p)=>s+C.parseAmount(p.amount),0n)),[6480000n,4340000n]);
  assert.throws(()=>F.encode(F.example(),F.demo));
});

test('rodzina: saldo po każdej wpłacie ma historyczny kurs, aktualna wycena ma kurs wybranej daty',()=>{
  const data=[...sample,payment(4,1,D,'15300')];
  const initial=read(data,{through:2}),first=read(data,{through:3}),second=read(data,{through:4}),now=read(data);
  assert.equal(initial.total.cents,10000000n);
  assert.deepEqual(first.groups.map(g=>g.cents),[6240000n,3120000n]);
  assert.deepEqual(second.groups.map(g=>g.cents),[4590000n,3060000n]);
  assert.deepEqual(now.groups.map(g=>g.cents),[4950000n,3300000n]);
  assert.deepEqual(now.movements.map(m=>m.cents),[6000000n,4000000n,3120000n,4590000n]);
  assert.equal(tln(now.total.tln),'15000,0000');
  assert.equal(now.loans[1].payments.length,1);
  assert.equal(data[0].amount,'60000');
});

test('rodzina: osobne pożyczki, zbiorcze saldo tej samej pary i brak kompensaty długu w przeciwnym kierunku',()=>{
  const entries=[...sample,loan(4,' mama  ','OLA',A,'1 000,00'),loan(5,'Ola','Mama',B,'520'),loan(6,'Brat','Zofia',D,'510'),payment(7,4,D,'510')];
  const r=read(entries);
  assert.equal(r.groups.length,4);
  assert.equal(r.groups[0].loans.length,2);
  assert.equal(tln(r.groups[0].tln),'12100,0000');
  assert.equal(r.groups[0].borrower,'Ola');
  assert.equal(r.groups[0].lender,'Mama');
  assert.deepEqual(r.groups.map(g=>g.cents),[6655000n,3300000n,55000n,55000n]);
  assert.equal(r.total.cents,10065000n);
  assert.equal(r.loans.find(l=>l.entry.id===1).cents,6600000n);
  assert.deepEqual(r.movements.map(m=>m.id),[1,2,4,3,5,6,7]);
  assert.deepEqual(read(entries,{through:3}).movements.map(m=>m.id),[1,2,4,3]);
});

test('salda osób: pożyczki w obu kierunkach, kilka umów z tą samą osobą, korekta i zapis',()=>{
  const entries=[...sample,loan(4,' mama  ','OLA',A,'1000'),loan(5,'Ola','Mama',B,'520'),
    loan(6,'Ola','Ania',B,'1040'),payment(7,4,D,'510'),payment(8,6,D,'255')];
  const r=read(entries,{strict:true});
  assert.equal(r.people.length,4);
  assert.deepEqual(dues(person(r,'Ola')),[9955000n,137500n]);
  assert.deepEqual(dues(person(r,'Mama')),[55000n,6655000n]);
  assert.deepEqual(dues(person(r,'Brat')),[0n,3300000n]);
  assert.deepEqual(dues(person(r,'Ania')),[82500n,0n]);
  assert.deepEqual(person(r,'Ola').payable.pairs.map(g=>[g.lender,g.loans.length]),[['Mama',2],['Brat',1]]);
  assert.deepEqual(person(r,'Ola').receivable.pairs.map(g=>g.borrower),['Mama','Ania']);
  assert.equal(tln(person(r,'Ola').payable.tln),'18100,0000');
  assert.equal(tln(person(r,'Ola').receivable.tln),'250,0000');
  assertTwoSides(r);
  const corrected=read(entries.map(e=>e.id===8?{...e,amount:'510'}:e));
  assert.deepEqual(dues(person(corrected,'Ola')),[9955000n,110000n]);
  assertTwoSides(corrected);
  const json=F.encode(entries,fixture);
  assert.equal('people' in JSON.parse(json),false);
  assert.deepEqual(read(F.decode(json,fixture)).people,r.people);
});

test('salda osób: Ola pożycza siostrze, zwrot nie spłaca ani mamy, ani brata',()=>{
  for(const share of [0,1,1000,1999,2000]){
    const data=F.sisterExample(share),sister=data.at(-1),month=sister.month;
    const entries=[...data,payment(sister.id+1,sister.id,month,'2600'),payment(sister.id+2,sister.id,month,'2600')];
    const at=id=>F.report(entries,F.demo,{through:id,strict:true});
    const before=at(sister.id-1),start=at(sister.id),partial=at(sister.id+1),done=at(sister.id+2);
    assert.equal(person(before,'Siostra'),undefined);
    assert.deepEqual(dues(person(before,'Ola')),[9360000n,0n]);
    assert.deepEqual(dues(person(start,'Ola')),[9360000n,520000n]);
    assert.deepEqual(dues(person(partial,'Ola')),[9360000n,260000n]);
    assert.deepEqual(dues(person(partial,'Siostra')),[260000n,0n]);
    assert.deepEqual(dues(person(done,'Ola')),[9360000n,0n]);
    assert.deepEqual(dues(person(done,'Siostra')),[0n,0n]);
    assert.equal(person(done,'Ola').receivable.pairs.length,0);
    for (const r of [before,start,partial,done]){
      assert.equal(tln(person(r,'Ola').payable.tln),'18000,0000');
      assert.equal(person(r,'Mama').receivable.cents,BigInt(10000+share)*520n);
      assert.equal(person(r,'Brat').receivable.cents,BigInt(8000-share)*520n);
      assertTwoSides(r);
    }
  }
});

test('salda osób: brak odczytu dotyczy tylko właściwej strony danej osoby',()=>{
  const data=[...sample,loan(4,'Ola','Ania',B,'520'),payment(5,1,'2025-03','300')];
  const r=read(data);
  assert.deepEqual(dues(person(r,'Ola')),[null,55000n]);
  assert.equal(person(r,'Ola').payable.tln,null);
  assert.equal(tln(person(r,'Ola').receivable.tln),'100,0000');
  assert.deepEqual(dues(person(r,'Mama')),[0n,null]);
  assert.deepEqual(dues(person(r,'Brat')),[0n,3300000n]);
  assert.deepEqual(dues(person(r,'Ania')),[55000n,0n]);
  assert.equal(person(r,'Ola').payable.pairs.find(g=>g.lender==='Brat').cents,3300000n);
  const previous=read(data,{through:4});
  assert.deepEqual(dues(person(previous,'Ola')),[9360000n,52000n]);
  assertTwoSides(previous);
});

test('salda osób: zaokrąglenia w groszach i pełne rozliczenie pozostawiają zgodne sumy',()=>{
  assert.deepEqual(read([]).people,[]);
  const small=read([loan(1,'Mama','Ola',A,'0,05'),loan(2,'Brat','Ola',A,'0,05')]);
  assert.equal(person(small,'Ola').payable.cents,12n);
  assert.equal(tln(person(small,'Ola').payable.tln),'0,0200');
  assertTwoSides(small);
  const done=F.report(F.example(2000,true),F.demo);
  assert.equal(done.people.length,3);
  for(const p of done.people){
    assert.deepEqual(dues(p),[0n,0n]);
    assert.equal(p.payable.pairs.length+p.receivable.pairs.length,0);
  }
  assertTwoSides(done);
});

test('rodzina: kilka wpłat w miesiącu, korekta wcześniejszej raty, wyrównanie końcówki w groszach',()=>{
  const entry=loan(1,'Ewa','Wojtek',A,'9 876,54');
  const data=[entry,payment(2,1,B,'123,40'),payment(3,1,B,'0,01'),payment(4,1,D,'710,50')];
  const r=read(data,{strict:true});
  const reference=C.ledger(fixture.rates,987654n,A,[{amount:12340n,month:B},{amount:1n,month:B},{amount:71050n,month:D}],E,{asOf:E});
  assert.equal(r.total.cents,reference.balancePLN);
  assert.equal(tln(r.total.tln),tln(reference.balanceTLN));
  const preview=F.preview(r.entries,fixture,1,B,5000n,2);
  assert.equal(preview.beforePLN,reference.rows[0].beforePLN);
  assert.equal(preview.afterPLN,preview.beforePLN-5000n);
  const due=F.preview(r.entries,fixture,1,E,0n).fullRepaymentPLN;
  assert.equal(read([...data,payment(5,1,E,F.amountText(due))],{strict:true}).total.cents,0n);
  assert.throws(()=>read([...data,payment(5,1,E,F.amountText(due+1n))],{strict:true}),/przekracza saldo/);
  assert.throws(()=>read([...data,payment(5,1,A,'9876,54')],{strict:true}),/przekracza saldo/);
});

test('rodzina: wpłata z miesiąca bez odczytu pozostaje nierozliczona wyłącznie na właściwej pożyczce',()=>{
  const data=[...sample,payment(4,1,'2025-03','3000'),payment(5,1,D,'1000')];
  const r=read(data);
  assert.equal(r.total.cents,null);
  assert.equal(r.total.tln,null);
  assert.equal(r.movements.at(-1).tln,null);
  assert.equal(r.loans[0].pending,true);
  assert.equal(r.loans[1].cents,3300000n);
  assert.equal(F.preview(r.entries,fixture,1,E,0n).status,'missing');
  const updated={...fixture,rates:{...fixture.rates,'2025-03':[102900,530000]}};
  const fixed=F.report(F.decode(F.encode(data,fixture),updated),updated);
  assert.equal(fixed.loans[0].pending,false);
  assert.ok(fixed.total.cents>0n);
  assert.equal(fixed.loans[1].cents,3300000n);
});

test('rodzina: odrzuca błędne strony, nazwy, daty, kwoty i atrapy pożyczek',()=>{
  for(const entry of [loan(1,'   ','Ola',A,'100'),loan(1,'oLA','Ola ',A,'100'),
    loan(1,'Mama','Ola',A,'-20'),loan(1,'Mama','Ola',A,'1.321'),loan(1,'Mama','Ola',A,'0'),
    loan(1,'Mama','Ola','2025-06','100'),loan(1,'Mama','Ola','2024-12','100'),
    loan(1,'Mama','Ola','2025-13','100'),loan(1,'Mama','Ola',A,'1e4'),
    payment(2,42,A,'1'),loan(-1,'Mama','Ola',A,'1')]) assert.throws(()=>read([entry]));
  assert.throws(()=>read([loan(1,'Mama','Ola',B,'1'),payment(2,1,A,'0,50')]),/przypadać po/);
  assert.throws(()=>read([...sample,sample[0]]),/Powtórzony/);
  assert.throws(()=>read([...sample,payment(4,1,'2025-06','500')]));
  assert.throws(()=>read(sample,{through:99}));
});

test('rodzina: plik przechowuje tylko potwierdzone wejścia, nie akceptuje zmienionych kursów ani obliczonych sald',()=>{
  const text=F.encode(sample,fixture);
  assert.deepEqual(F.decode(text,fixture),read(sample).entries);
  const data=JSON.parse(text);
  data.entries[0].balance=0;
  assert.equal(read(F.decode(JSON.stringify(data),fixture)).groups[0].cents,6600000n);
  data.rates[0].anchor=514000;
  assert.throws(()=>F.decode(JSON.stringify(data),fixture),/Kurs we wpisie/);
  assert.throws(()=>F.decode('null',fixture));
  assert.throws(()=>F.decode('{"format":"obcy"}',fixture));
  assert.throws(()=>F.decode(text,F.demo));
});

test('rodzina: rzeczywisty początek TIP-0004 zachowuje kwoty i odrębne serie',()=>{
  const html=fs.readFileSync(path.join(root,'kalkulator-rodzinny.html'),'utf8');
  const embedded=id=>html.split('id="'+id+'">')[1].split('</script>')[0];
  const book=C.withEffectiveRates(JSON.parse(embedded('contract-rates')),JSON.parse(embedded('talent-effective-data')));
  const context={first:'1996-01',asOf:'2027-01',rates:book};
  const data=[loan(1,'Babcia','Iza','2026-10','5825,30'),payment(2,1,'2027-01','581,95')];
  const result=F.report(data,context,{strict:true});
  assert.equal(result.movements[0].reading.basis,'historical');
  assert.equal(result.movements[1].reading.basis,'effective');
  assert.equal(result.movements[1].reading.anchor,581947);
  assert.equal(result.movements[1].reading.publishedOn,'2026-12-25');
  assert.equal(result.total.cents,523752n);
  assert.equal(embedded('contract-core'),fs.readFileSync(path.join(root,'prototyp/src/kalkulator_core.js'),'utf8').trimEnd());
  for(const [id,file] of [['book-script','rodzina.js'],['book-core','rodzina_core.js']]){
    assert.equal(embedded(id),fs.readFileSync(path.join(root,'prototyp/src',file),'utf8').trimEnd());
  }
});

const playwrightPath=process.env.TALENT_QA_PLAYWRIGHT_MODULE;
async function withPage(fn){
  const {chromium}=require(playwrightPath);
  const browser=await chromium.launch({executablePath:process.env.TALENT_QA_CHROME||undefined,headless:true});
  try {
    const p=await browser.newPage({locale:'pl-PL',timezoneId:'Europe/Warsaw',viewport:{width:1366,height:910},offline:true,acceptDownloads:true});
    p.setDefaultTimeout(5000);
    await p.addInitScript(()=>{
      const Original=Date;
      globalThis.Date=class extends Original{
        constructor(...args){ super(...(args.length?args:['2027-01-11T12:00:00Z'])); }
        static now(){return new Original('2027-01-11T12:00:00Z').getTime();}
      };
    });
    const unexpected=[];
    p.on('request',req=>{if(/^https?:/.test(req.url())) unexpected.push(req.url());});
    p.on('pageerror',err=>unexpected.push(err.message));
    const visit=(file,hash='')=>p.goto(pathToFileURL(path.join(root,file+'.html')).href+hash);
    const field=id=>p.locator('#book-'+id);
    const setPeriod=async m=>{
      const selects=field('period').locator('select');
      await selects.first().selectOption(m.slice(0,4));
      await selects.last().selectOption(m.slice(5));
    };
    const number=async locator=>(await locator.innerText()).replace(/\s/g,'');
    await fn({p,visit,field,setPeriod,number});
    assert.deepEqual(unexpected,[]);
  } finally { await browser.close(); }
}

test('rodzina w przeglądarce: wpisy, korekta, stany w czasie, zapamiętanie, plik, usuwanie i cofanie',
{skip:!playwrightPath,timeout:60000},async()=>withPage(async({p,visit,field,setPeriod,number})=>{
  await visit('kalkulator-rodzinny');
  const fill=(id,value)=>field(id).fill(value);
  const click=id=>field(id).click();
  const personTable=field('persons-table');
  const ola=personTable.locator('tbody').filter({has:p.getByRole('button',{name:'Ola · szczegóły rozliczeń'})});
  assert.ok(await field('persons').isHidden());
  const add=async(from,to,amount,m,note)=>{
    await fill('lender',from);await fill('borrower',to);await fill('amount',amount);
    if(m)await setPeriod(m);
    if(note){await field('note-box').locator('summary').click();await fill('note',note);}
    await click('submit');
  };
  await add('Mama','Ola','5 825,30','2026-10','<b>zakup</b>');
  assert.match(await number(field('total')),/5819,47zł1000TLN/);
  assert.equal(await field('lines').locator('b').count(),0);
  assert.ok((await field('lines').innerText()).includes('<b>zakup</b>'));
  await add('Brat','Ola','2000');
  await add('Mama','Ola','3000');
  await add('Ola','Brat','500');
  assert.equal(await p.locator('.book-pair').count(),3);
  assert.equal(await p.locator('.book-multiple').count(),1);
  assert.match(await number(field('pairs')),/8819,47zł/);
  assert.match(await number(field('total')),/11319,47zł/);
  assert.equal(await personTable.locator('tbody').count(),3);
  assert.match(await number(ola.locator('.book-payable')),/10819,47zł/);
  assert.match(await number(ola.locator('.book-receivable')),/500,00zł/);
  await ola.locator('button').press('Enter');
  const parts=ola.locator('.book-person-side');
  assert.equal(await parts.first().locator('li').count(),2);
  assert.equal(await parts.last().locator('li').count(),1);
  assert.match(await number(parts.first()),/Mama8819,47zł/);
  assert.match(await number(parts.first()),/Brat2000,00zł/);
  assert.match(await number(parts.last()),/Brat500,00zł/);
  assert.equal(await p.evaluate(()=>localStorage.getItem('tln-family-v1')),null);
  await click('new-payment');
  await field('loan-id').selectOption('2');
  await fill('amount','2 000,01');
  assert.ok(await field('submit').isDisabled());
  assert.match(await number(field('error')),/0,01zł/);
  await click('pay-all');
  assert.equal(await field('amount').inputValue(),'2000,00');
  await fill('amount','450,05');
  assert.match(await number(field('preview')),/1549,95zł/);
  await click('submit');
  assert.match(await number(field('pairs')),/1549,95zł/);
  assert.match(await number(field('total')),/10869,42zł/);
  assert.match(await number(parts.first()),/Brat1549,95zł/);
  assert.match(await number(parts.last()),/Brat500,00zł/);
  await p.getByRole('button',{name:'Salda po wpisie nr 1',exact:true}).click();
  assert.match(await number(field('total')),/5825,30zł/);
  assert.equal(await personTable.locator('tbody').count(),2);
  assert.match(await number(ola.locator('.book-payable')),/5825,30zł/);
  assert.match(await number(ola.locator('.book-receivable')),/0,00zł0TLN/);
  assert.equal(await p.locator('.book-pair').count(),1);
  await click('current');
  await p.getByRole('button',{name:'Edytuj wpis nr 5',exact:true}).click();
  await setPeriod('2026-09');
  assert.ok(await field('submit').isDisabled());
  await field('period').locator('button').click();
  await fill('amount','500');
  await click('submit');
  assert.match(await number(field('pairs')),/1500,00zł/);
  await field('filter').selectOption('2');
  assert.equal(await field('lines').locator('li').count(),2);
  assert.match(await number(ola.locator('.book-payable')),/10319,47zł/);
  assert.match(await number(ola.locator('.book-receivable')),/500,00zł/);
  p.once('dialog',d=>d.accept());
  await p.getByRole('button',{name:'Usuń wpis nr 2',exact:true}).click();
  assert.equal(await field('lines').locator('li').count(),3);
  assert.match(await number(ola.locator('.book-payable')),/8819,47zł/);
  await click('undo');
  assert.equal(await field('lines').locator('li').count(),5);
  assert.match(await number(ola.locator('.book-payable')),/10319,47zł/);
  await field('remember').check();
  await p.reload();
  assert.equal(await field('lines').locator('li').count(),5);
  assert.ok(await field('remember').isChecked());
  assert.match(await number(ola.locator('.book-receivable')),/500,00zł/);
  const downloaded=p.waitForEvent('download');
  await click('download');
  const file=await downloaded;
  const downloadedPath=await file.path();
  const encoded=JSON.parse(fs.readFileSync(downloadedPath,'utf8'));
  assert.equal(encoded.entries.length,5);
  await click('demo');
  await click('finish-demo');
  assert.match(await field('total').innerText(),/Wszystkie pożyczki spłacone/);
  assert.equal(await personTable.locator('.book-paid').count(),3);
  assert.equal(await personTable.locator('.book-zero').count(),6);
  await click('own');
  assert.equal(await field('lines').locator('li').count(),5);
  assert.equal(JSON.parse(await p.evaluate(()=>localStorage.getItem('tln-family-v1'))).entries.length,5);
  p.once('dialog',d=>d.accept());
  await field('remember').uncheck();
  await p.reload();
  assert.equal(await field('lines').locator('li').count(),0);
  await field('file').setInputFiles(downloadedPath);
  await field('lines').locator('li').first().waitFor();
  assert.equal(await field('lines').locator('li').count(),5);
  assert.match(await number(ola.locator('.book-payable')),/10319,47zł/);
  await field('file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"other"}')});
  await p.waitForFunction(()=>document.querySelector('#book-storage-info').innerText.includes('Nie wczytano'));
  assert.equal(await field('lines').locator('li').count(),5);
  p.once('dialog',d=>d.dismiss());
  await click('clear');
  assert.equal(await field('lines').locator('li').count(),5);
  p.once('dialog',d=>d.accept());
  await click('clear');
  assert.equal(await field('lines').locator('li').count(),0);
  assert.equal(await personTable.locator('tbody').count(),0);
  assert.ok(await field('persons').isHidden());
}));

test('salda osób w przeglądarce: przykład siostry, obie strony, wcześniejsze wpisy, telefon i wydruk',
{skip:!playwrightPath,timeout:60000},async()=>withPage(async({p,visit,field,number})=>{
  await visit('mieszkanie-z-pomoca-rodziny');
  await p.locator('a[href$="#przyklad-osoby"]').click();
  const table=field('persons-table');
  const ola=table.locator('tbody').first(),button=ola.locator('button');
  assert.equal(await button.innerText(),'Ola');
  assert.equal(await button.getAttribute('aria-expanded'),'true');
  assert.equal(await table.locator('tbody').count(),4);
  assert.match(await number(ola.locator('.book-payable')),/93600,00zł18000TLN/);
  assert.match(await number(ola.locator('.book-receivable')),/5200,00zł1000TLN/);
  await button.press('Space');
  assert.ok(await ola.locator('.book-person-details').isHidden());
  await ola.locator('.book-payable').click();
  assert.ok(await ola.locator('.book-person-details').isVisible());
  assert.match(await number(ola.locator('.book-person-details')),/Mama62400,00zł12000TLNBrat31200,00zł6000TLN.*Siostra5200,00zł1000TLN/);
  await field('to-loans').click();
  await field('reset-demo').click();
  assert.equal(await table.locator('tbody').count(),3);
  await field('sister-demo').click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'book-persons');
  await field('undo').click();
  assert.equal(await table.locator('tbody').count(),3);
  assert.doesNotMatch(p.url(),/#przyklad-osoby/);
  await field('sister-demo').click();
  await field('amount').fill('2550');
  await field('submit').click();
  await field('to-persons').click();
  assert.match(await number(ola.locator('.book-payable')),/91800,00zł18000TLN/);
  assert.match(await number(ola.locator('.book-receivable')),/2550,00zł500TLN/);
  await p.getByRole('button',{name:'Salda po wpisie nr 3',exact:true}).click();
  assert.equal(await table.locator('tbody').count(),3);
  assert.match(await field('persons-at').innerText(),/Po wpisie nr 3/);
  assert.match(await number(ola.locator('.book-receivable')),/0,00zł0TLN/);
  await field('persons-current').click();
  assert.match(await number(ola.locator('.book-receivable')),/2550,00zł500TLN/);
  for(const width of [320,390,620,621,781,1366]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Szerokość '+width);
    assert.equal(await ola.locator('.book-mobile-label').first().isVisible(),width<=620);
  }
  await p.emulateMedia({media:'print'});
  assert.ok(await button.isVisible());
  assert.ok(await field('to-loans').isHidden());
  assert.match(await number(table),/Siostra2550,00zł500TLN/);
  await p.emulateMedia({media:'screen'});
  await field('own').click();
  assert.ok(await field('persons').isHidden());
  assert.equal(await p.evaluate(()=>localStorage.getItem('tln-family-v1')),null);
}));

test('rodzina w przeglądarce: nagłówek, wybór motywu, przejście z suwaka, historia Oli i telefon offline',
{skip:!playwrightPath,timeout:60000},async()=>withPage(async({p,visit,field,number})=>{
  await p.setViewportSize({width:390,height:844});
  await visit('index');
  assert.equal(await p.locator('header .theme-btn').count(),3);
  assert.equal(await p.locator('footer .theme-btn').count(),0);
  assert.match(await p.locator('.hero').innerText(),/Pożyczkodawca i pożyczkobiorca korzystają z jednej, publicznie dostępnej miary wartości/);
  assert.equal(await p.getByText('Kiedy ceny rosną szybciej niż wynagrodzenia,',{exact:false}).count(),1);
  for (const t of ['dark','light','sepia']) {
    await p.locator('[data-theme-btn="'+t+'"]').click();
    assert.equal(await p.locator('html').getAttribute('data-theme'),t);
    assert.ok((await p.locator('.theme-btn.active').boundingBox()).y<80);
  }
  await p.getByRole('button',{name:'Po połowie'}).click();
  await p.locator('#split-example').click();
  assert.match(p.url(),/kalkulator-rodzinny\.html#przyklad=1000$/);
  assert.match(await number(field('pairs')),/11000TLN/);
  assert.match(await number(field('pairs')),/7000TLN/);
  await field('finish-demo').click();
  assert.match(await number(field('total')),/0,00zł0TLN/);
  await p.getByRole('button',{name:'Salda po wpisie nr 3',exact:true}).click();
  assert.match(await number(field('pairs')),/12000TLN/);
  assert.match(await number(field('pairs')),/6000TLN/);
  await field('current').click();
  await field('reset-demo').click();
  await field('amount').fill('15300');
  assert.match(await number(field('preview')),/8000TLN/);
  await field('submit').click();
  assert.match(await number(field('pairs')),/8000TLN/);
  for(const width of [320,375,390,768,781,900,1081,1366]){
    await p.setViewportSize({width,height:844});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Szerokość '+width);
    assert.ok(await p.locator('header .theme-btn.active').isVisible());
  }
  await field('own').click();
  assert.equal(await field('lines').locator('li').count(),0);
  await visit('index');
  await p.locator('#rodzina a[href="kalkulator-rodzinny.html"]').click();
  assert.ok(await field('lender').isVisible());
}));

test('rodzina w przeglądarce: długa historia nie zmienia sum, wydruk obejmuje wszystkie wpisy',
{skip:!playwrightPath,timeout:60000},async()=>withPage(async({p,visit,field,number})=>{
  await visit('kalkulator-rodzinny');
  const records=[loan(1,'Mama','Ola','2027-01','5000')];
  for(let id=2;id<=52;id++) records.push(payment(id,1,'2027-01','10'));
  const content=await p.evaluate(entries=>{
    const C=TalentCalc;
    const rates=C.withEffectiveRates(JSON.parse(document.getElementById('contract-rates').textContent),
      JSON.parse(document.getElementById('talent-effective-data').textContent));
    return TalentFamily.encode(entries,{first:'1996-01',asOf:'2027-01',rates});
  },records);
  await field('file').setInputFiles({name:'familia.json',mimeType:'application/json',buffer:Buffer.from(content)});
  await field('more').waitFor();
  assert.equal(await field('lines').locator('li').count(),30);
  assert.match(await number(field('total')),/4490,00zł/);
  await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  assert.equal(await field('lines').locator('li').count(),52);
  await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert.equal(await field('lines').locator('li').count(),30);
  await field('more').click();
  assert.equal(await field('lines').locator('li').count(),52);
  assert.match(await number(field('total')),/4490,00zł/);
  assert.equal(await field('more').isVisible(),false);
}));
