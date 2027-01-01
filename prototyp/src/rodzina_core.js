// Ewidencja wielu osobnych pożyczek. Jednostki i rozliczenia pojedynczej
// pożyczki pochodzą z tego samego modułu co w kalkulatorze umowy.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./kalkulator_core.js'));
  else root.TalentFamily = factory(root.TalentCalc);
})(globalThis, function (C) {
  'use strict';

  const FORMAT = 'talent-rodzina-1';
  const MAX_RECORDS = 5000;
  // Klucze tego osobnego scenariusza oznaczają kolejne lata opowieści.
  // Nie trafiają do publicznego rejestru ani do plików z własnymi rozliczeniami.
  const steps = ['2001-01', '2002-01', '2003-01', '2004-01'];
  const exampleRates = Object.fromEntries(steps.map((key,i) => [key, [100000, [500000,520000,510000,550000][i]]]));
  const demo = {rates:exampleRates, asOf:steps.at(-1), steps};
  function example(brotherShare = 2000, complete = false) {
    if (!Number.isInteger(brotherShare) || brotherShare < 0 || brotherShare > 2000) throw new Error('Nieprawidłowy podział.');
    if (complete) brotherShare = 2000;
    const entries = [
      {id:1,kind:'loan',lender:'Mama',borrower:'Ola',month:steps[0],amount:'60000'},
      {id:2,kind:'loan',lender:'Brat',borrower:'Ola',month:steps[0],amount:'40000'},
    ];
    const add = (loanId,index,cents) => {
      if (cents > 0) entries.push({kind:'payment',id:entries.length+1,loanId,month:steps[index],amount:amountText(BigInt(cents))});
    };
    add(1,1,(2000-brotherShare)*520);
    add(2,1,brotherShare*520);
    if (complete) {
      add(1,2,1530000);
      add(1,3,4950000);
      add(2,3,3300000);
    }
    return entries;
  }
  function sisterExample(brotherShare = 2000) {
    const entries = example(brotherShare);
    entries.push({kind:'loan',id:entries.length+1,lender:'Ola',borrower:'Siostra',month:steps[1],amount:'5200'});
    return entries;
  }

  const order = (a,b) => a.month.localeCompare(b.month) || a.id-b.id;
  const amountText = cents => (cents/100n).toString()+','+String(cents%100n).padStart(2,'0');
  const pln = cents => cents == null ? '—' :
    (cents/100n).toLocaleString('pl-PL',{useGrouping:'always'})+','+String(cents%100n).padStart(2,'0')+' zł';
  const key = value => value.normalize('NFC').toLocaleLowerCase('pl-PL');
  function clean(value, maxLength) {
    if (typeof value !== 'string' || value.length > maxLength || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value)) {
      throw new Error('Sprawdź długość i znaki w nazwie lub notatce.');
    }
    return value.normalize('NFC').trim().replace(/\s+/gu,' ');
  }
  function validId(id) {
    if (!Number.isSafeInteger(id) || id < 1 || id > 999999999) throw new Error('Nieprawidłowy numer wpisu.');
    return id;
  }
  function normalize(entries, context) {
    if (!Array.isArray(entries) || entries.length > MAX_RECORDS) throw new Error('Błędna lista lub więcej niż 5000 wpisów.');
    const ids = new Set(), people = new Map();
    const name = input => {
      const value = clean(input, 60);
      if (!value) throw new Error('Wpisz, kto pożyczył pieniądze i kto je otrzymał.');
      if (!people.has(key(value))) people.set(key(value),value);
      return people.get(key(value));
    };
    return entries.map(record => {
      if (!record || typeof record !== 'object') throw new Error('Nieprawidłowy wpis.');
      const {id,kind,month,amount} = record;
      validId(id);
      if (ids.has(id)) throw new Error('Powtórzony numer wpisu.');
      ids.add(id);
      C.monthIndex(month);
      if (month > context.asOf) throw new Error('Przyszłe przelewy nie mogą wejść do salda.');
      if (context.steps ? !context.steps.includes(month) : month < context.first) throw new Error('Miesiąc poza zakresem kalkulatora.');
      if (typeof amount !== 'string' || amount.length > 32) throw new Error('Sprawdź kwotę przelewu.');
      const canonical = amountText(C.parseAmount(amount));
      if (canonical.length > 28) throw new Error('Kwota jest za długa. Sprawdź liczbę cyfr.');
      const entry = {id,kind,month,amount:canonical,note:clean(record.note ?? '',100)};
      if (kind === 'loan') {
        entry.lender = name(record.lender);
        entry.borrower = name(record.borrower);
        if (entry.lender === entry.borrower) throw new Error('Wpisz dwie różne osoby. Przy takich samych imionach dodaj inicjały.');
      } else if (kind === 'payment') {
        entry.loanId = validId(record.loanId);
      } else throw new Error('Nieznany rodzaj przelewu.');
      return entry;
    }).sort(order);
  }

  // Saldo PLN jest sumą kwot potrzebnych do zamknięcia poszczególnych
  // pożyczek w groszach. Sumę TLN zaokrąglamy dopiero przy wyświetlaniu.
  function addTLN(a,b) {
    if (!a || !b) return null;
    let x = a.d, y = b.d;
    while (y) [x,y] = [y,x%y];
    return {n:a.n*(b.d/x)+b.n*(a.d/x), d:a.d*(b.d/x)};
  }
  function total(balances) {
    let tln = {n:0n,d:1n}, cents = 0n;
    for (const balance of balances) {
      tln = addTLN(tln,balance.tln);
      cents = cents === null || balance.cents === null ? null : cents+balance.cents;
    }
    return {tln,cents};
  }
  // Para występuje raz po każdej stronie. Nie kompensujemy wzajemnych
  // pożyczek, a brak kursu obciąża tylko właściwą stronę obu osób.
  function balancesByPerson(groups) {
    const people = new Map();
    function person(name) {
      if (!people.has(name)) people.set(name,{name,payable:[],receivable:[]});
      return people.get(name);
    }
    for (const group of groups) {
      const borrower = person(group.borrower), lender = person(group.lender);
      if (group.tln?.n === 0n) continue;
      borrower.payable.push(group);
      lender.receivable.push(group);
    }
    const side = pairs => ({pairs,...total(pairs)});
    return Array.from(people.values(),p=>({
      name:p.name,payable:side(p.payable),receivable:side(p.receivable)
    }));
  }
  function report(entries, context, {through=null, strict=false}={}) {
    const all = normalize(entries,context);
    const cutoff = through === null ? null : all.find(r=>r.id===through);
    if (through !== null && !cutoff) throw new Error('Brak wybranego wpisu.');
    const sorted = cutoff ? all.filter(r=>order(r,cutoff)<=0) : all;
    const {rates,asOf} = context;
    const month = cutoff?.month ?? (context.steps ? sorted.at(-1)?.month ?? context.steps[0] : asOf);
    const byId = new Map(), movements = new Map();
    for (const row of sorted) {
      if (row.kind === 'loan') byId.set(row.id,{entry:row,payments:[]});
      else {
        const loan = byId.get(row.loanId);
        if (!loan) throw new Error('Spłata musi przypadać po udzieleniu wskazanej pożyczki lub w tym samym miesiącu.');
        loan.payments.push(row);
      }
    }
    const pairs = new Map();
    for (const loan of byId.values()) {
      const r = loan.entry;
      const payments = loan.payments.map(p=>({amount:C.parseAmount(p.amount),month:p.month}));
      const principal = C.parseAmount(r.amount);
      const ledger = C.ledger(rates,principal,r.month,payments,month,{asOf});
      loan.tln = ledger.balanceTLN;
      loan.settled = loan.tln?.n === 0n;
      loan.cents = loan.settled ? 0n : ledger.balancePLN;
      if (loan.cents === 0n && !loan.settled) {
        loan.cents = C.previewPayment(rates,principal,r.month,payments,{month,amount:0n},
          {asOf,preview:false}).fullRepaymentPLN;
      }
      loan.pending = !loan.tln;
      movements.set(r.id,{...r,loan,reading:ledger.opening,delta:ledger.initialTLN,
        tln:ledger.initialTLN,cents:ledger.initialTLN ? principal : null});
      for (const item of ledger.rows) {
        const p = loan.payments[item.inputIndex];
        if (strict && item.overpaidPLN > 0n) {
          throw new Error('Spłata nr '+p.id+' przekracza saldo pożyczki nr '+r.id+' o '+pln(item.overpaidPLN)+
            '. Sprawdź również późniejsze wpłaty.');
        }
        movements.set(p.id,{...p,loan,reading:item.reading,delta:item.appliedTLN,
          tln:item.balanceTLN,cents:item.balancePLN,overpaid:item.overpaidPLN});
      }
      const pairKey = JSON.stringify([r.borrower,r.lender]);
      if (!pairs.has(pairKey)) pairs.set(pairKey,{borrower:r.borrower,lender:r.lender,loans:[]});
      pairs.get(pairKey).loans.push(loan);
    }
    const loans = [...byId.values()];
    const groups = Array.from(pairs.values(),g=>({...g,...total(g.loans)}));
    return {entries:all,month,loans,through,quote:C.reading(rates,month,{asOf}),total:total(loans),
      groups,people:balancesByPerson(groups),
      movements:sorted.map(r=>movements.get(r.id))};
  }
  function preview(entries, context, loanId, month, amount, editingId = null) {
    const loan = entries.find(r=>r.kind==='loan' && r.id===loanId);
    if (!loan) throw new Error('Wybierz pożyczkę, której dotyczy ta spłata.');
    C.monthIndex(month);
    if (month<loan.month) throw new Error('Spłata nie może poprzedzać pożyczki.');
    const before = entries.filter(r=>r.kind==='payment' && r.loanId===loanId && r.id!==editingId &&
      (r.month<month || (r.month===month && (editingId===null || r.id<editingId))));
    return C.previewPayment(context.rates,C.parseAmount(loan.amount),loan.month,
      before.map(p=>({month:p.month,amount:C.parseAmount(p.amount)})),
      {month,amount},{asOf:context.asOf,preview:false});
  }
  function encode(entries,context) {
    if (context.steps) throw new Error('Przykład ma własne kursy i nie jest częścią Twojej historii.');
    const state = report(entries,context);
    const records = state.movements.map(m=>({id:m.id,anchor:m.reading.anchor}));
    return JSON.stringify({format:FORMAT,entries:state.entries,rates:records},null,2);
  }
  function decode(text,context) {
    const data = JSON.parse(text);
    if (context.steps || data?.format!==FORMAT || !Array.isArray(data.rates)) throw new Error('Wybierz plik z kalkulatora rodzinnego.');
    const state = report(data.entries,context);
    if (data.rates.length !== state.entries.length) throw new Error('Brakuje informacji o kursach zapisanych przelewów.');
    state.movements.forEach((m,i)=>{
      const rate = data.rates[i];
      if (!rate || rate.id!==m.id || (rate.anchor!==null && rate.anchor!==m.reading.anchor)) {
        throw new Error('Kurs we wpisie nr '+m.id+' różni się od danych tej wersji strony. Sprawdź rejestr publikacji.');
      }
    });
    return state.entries;
  }
  return {report,preview,amountText,pln,encode,decode,example,sisterExample,demo};
});
