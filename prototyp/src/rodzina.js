// Obsługa kalkulatora rodzinnego. Przelewy pozostają lokalne.
// Nazwy osób i notatki wstawiamy wyłącznie jako tekst.
(() => {
  'use strict';
  const C = window.TalentCalc, F = window.TalentFamily;
  const $ = id => document.getElementById('book-'+id);
  const registry = JSON.parse(document.getElementById('talent-effective-data').textContent);
  const rates = C.withEffectiveRates(JSON.parse(document.getElementById('contract-rates').textContent),registry);
  const first = Object.keys(rates).sort()[0];
  const storageKey = 'tln-family-v1';
  const ownContext = () => ({rates,first,asOf:C.todayWarsaw().month});
  const match = location.hash.match(/^#przyklad(-osoby)?(?:=(\d{1,4}))?$/);
  const share = match?.[2] && Number(match[2])<=2000 ? Number(match[2]) : 2000;
  let demo = Boolean(match), sisterMode = Boolean(match?.[1]);
  const own = {entries:[],undo:null,expanded:new Set()};
  const sample = {entries:sisterMode?F.sisterExample(share):F.example(share),undo:null,
    expanded:new Set(sisterMode?['Ola']:[])};
  const book = () => demo ? sample : own;
  const context = () => demo ? F.demo : ownContext();
  const currency = F.pln;
  const shortTLN = t => t==null ? '—' : (t.n>0n && C.roundRatio(t.n*10000n,t.d)===0n ? '< 0,0001' :
    C.formatTLN(t,4).replace(/,0000$/,'').replace(/(,\d{2})00$/,'$1'))+' TLN';
  const rate = q => q?.anchor ? (q.anchor/100000).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:5})+' zł' : 'brak kursu';
  const months = new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'});
  const period = m => demo ? $('stage').options[F.demo.steps.indexOf(m)]?.text :
    months.format(new Date(m+'-01T00:00:00Z'));
  const day = date => date.split('-').reverse().join('.');
  const who = loan => loan.borrower+' → '+loan.lender;
  const loanLabel = r => who(r)+' · nr '+r.id+' · '+period(r.month);
  const both = (t,cents) => t==null ? 'Czeka na kurs' : shortTLN(t)+' · '+currency(cents);
  const money = entry => C.parseAmount(entry.amount);
  const nextId = rows => rows.reduce((id,row)=>Math.max(id,row.id+1),1);
  const chosen = () => Number($('loan-id').value);
  let mode='loan',editing=null,through=null,current,loadedText=null;
  const historyPageSize=30;
  let visibleRows=historyPageSize;
  const picker = window.TalentMonthPicker('book-period',first,C.todayWarsaw().month,preview);
  const month = () => demo ? F.demo.steps[$('stage').selectedIndex] : picker.get();

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== null && text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(label, fn, title, cls='') {
    const b = el('button',label,cls);
    b.type='button';
    if (title) b.setAttribute('aria-label',title);
    b.addEventListener('click',fn);
    return b;
  }
  const msg = text => { $('status').textContent = text; };
  const error = text => { $('error').textContent = text; };
  function proof(q) {
    if (!q?.anchor) return 'Brak odczytu za ten miesiąc. Wpis pozostaje bez wyceny do czasu uzupełnienia danych.';
    if (demo) return 'Kurs z historii Oli. Te przykładowe wartości służą wyłącznie do ćwiczenia.';
    if (q.basis==='historical') return 'Rekonstrukcja za '+period(q.month)+'. Ten odczyt mógł być znany dopiero po przelewie.';
    return 'Odczyt za '+period(q.observationMonth)+', ogłoszony '+day(q.publishedOn)+'. W miesiącu przelewu obowiązuje ostatni kurs ogłoszony przed jego rozpoczęciem.';
  }
  function transactionMonth() {
    const m=month();
    if (!m) throw new Error('Wybierz rok i miesiąc przelewu.');
    return m;
  }
  function fullPreview(amount=0n) {
    return F.preview(current.entries,context(),chosen(),transactionMonth(),amount,editing);
  }
  function preview() {
    error('');
    const area = $('preview');
    area.replaceChildren();
    $('pay-all').disabled=true;
    $('submit').disabled=false;
    const payment = mode==='payment';
    const target = current.loans.find(l=>l.entry.id===chosen());
    $('loan-info').textContent = target ? 'Pożyczono '+currency(money(target.entry))+
      (target.entry.note ? ' · '+target.entry.note : '') : '';
    if (payment && !target) {
      area.textContent = current.loans.length ? 'Wszystkie pożyczki są rozliczone.' : 'Najpierw dodaj pożyczkę, a potem przypisz do niej spłatę.';
      $('submit').disabled=true;
      return;
    }
    try {
      const m = transactionMonth(), ctx=context(), q=C.reading(ctx.rates,m,{asOf:ctx.asOf});
      const raw=$('amount').value.trim(), amount=raw ? C.parseAmount(raw) : 0n;
      const reading=q.anchor ? '1 TLN = '+rate(q) : 'Brak odczytu za ten miesiąc';
      const source=demo?'Przykład':q.basis==='historical'?'Rekonstrukcja historyczna':'Kurs miesięczny';
      area.append(el('div',source+' · '+reading,'book-minor'));
      if (payment) {
        const p = fullPreview(amount);
        if (p.status==='known') {
          $('pay-all').disabled=p.fullRepaymentPLN<=0n;
          area.append(el('div','Przed wpłatą · '+both(p.beforeTLN,p.fullRepaymentPLN)));
          if (p.overpaidPLN>0n) throw new Error('Wpłata przewyższa dług o '+currency(p.overpaidPLN)+'. Maksymalna spłata to '+currency(p.fullRepaymentPLN)+'.');
          if (amount>0n) area.append(el('strong','Po wpłacie · '+both(p.afterTLN,p.afterPLN)));
          if (target.payments.some(row=>row.id!==editing && (row.month>m || (row.month===m && editing && row.id>editing)))) {
            area.append(el('div','Po zapisie sprawdzimy też późniejsze wpłaty.','book-minor'));
          }
          return;
        }
      } else if (q.anchor) {
        if (amount>0n) {
          const value=C.ledger(ctx.rates,amount,m,[],m,{asOf:ctx.asOf});
          area.append(el('strong','Do oddania · '+shortTLN(value.initialTLN)));
        }
        if (editing && current.loans.find(l=>l.entry.id===editing)?.payments.length)
          area.append(el('div','Zmiana obejmie wszystkie spłaty tej pożyczki.','book-minor'));
        return;
      }
      area.append(el('div','Możesz zapisać przelew. Brakuje danych do obliczenia salda tej pożyczki.','book-caution'));
    } catch (e) {
      $('submit').disabled=true;
      error(e.message);
    }
  }

  function setForm(kind='loan', loanId=null, entry=null) {
    mode=kind;
    editing=entry?.id ?? null;
    const payment=kind==='payment';
    $('form-title').textContent=entry?'Popraw wpis nr '+entry.id:'Nowy wpis';
    $('new-loan').setAttribute('aria-pressed',String(!payment));
    $('new-payment').setAttribute('aria-pressed',String(payment));
    $('new-loan').disabled=$('new-payment').disabled=Boolean(entry);
    $('parties').hidden=payment;
    $('target').hidden=$('pay-all').hidden=!payment;
    $('period').hidden=demo;
    $('stage-label').hidden=!demo;
    $('cancel').hidden=!entry;
    $('submit').textContent=entry?'Zapisz zmiany':payment?'Zapisz spłatę':'Dodaj pożyczkę';
    $('lender').value=entry?.lender ?? '';
    $('borrower').value=entry?.borrower ?? '';
    $('amount').value=entry?.amount ?? '';
    $('note').value=entry?.note ?? '';
    $('note-box').open=Boolean(entry?.note);
    const targets=current.loans.filter(l=>!l.settled || l.entry.id===loanId);
    $('loan-id').replaceChildren(...targets.map(l=>new Option(loanLabel(l.entry),l.entry.id)));
    if (loanId!==null) $('loan-id').value=loanId;
    if (demo) {
      const suggested=payment ? F.demo.steps[2] : current.month;
      $('stage').selectedIndex=F.demo.steps.indexOf(entry?.month ?? (suggested<current.month?current.month:suggested));
    } else picker.set(entry?.month ?? C.todayWarsaw().month,false);
    preview();
  }

  function focusEntry() {
    $('form-title').scrollIntoView({block:'start'});
    $(mode==='payment'?'amount':'lender').focus({preventScroll:true});
  }
  function actionForLoan(loan) {
    const r=loan.entry;
    return button('Dodaj spłatę',()=>{
      if (through!==null) showBalances(null);
      setForm('payment',r.id);
      focusEntry();
    },'Dodaj spłatę · '+loanLabel(r),'book-repay');
  }
  function values(tln,cents) {
    const stack=el('div',null,'book-values');
    if (!tln) stack.append(el('strong','Czeka na kurs'));
    else stack.append(el('strong',currency(cents)),el('span',shortTLN(tln)));
    return stack;
  }
  function groupLine(group) {
    const row=el('li',null,'book-pair');
    const header=el('div',null,'book-pair-head');
    const info=el('div',null,'book-names');
    info.append(el('strong',who(group)));
    const single=group.loans.length===1 ? group.loans[0] : null;
    info.append(el('span',single?'Nr '+single.entry.id+' · '+period(single.entry.month):
      'Liczba pożyczek · '+group.loans.length));
    header.append(info,values(group.tln,group.cents));
    row.append(header);
    if (single) {
      if (single.settled) row.append(el('span','Spłacona','book-paid'));
      else if (through===null) row.append(actionForLoan(single));
    } else {
      const details=el('details',null,'book-multiple');
      details.append(el('summary',through===null && group.loans.some(l=>!l.settled)?
        'Wybierz pożyczkę do spłaty':'Zobacz osobne pożyczki'));
      for (const loan of group.loans) {
        const item=el('div',null,'book-subloan'), r=loan.entry;
        item.append(el('b','Nr '+r.id+' · '+period(r.month)+' · '+currency(money(r))));
        if (r.note) item.append(el('span',r.note));
        item.append(el('span',loan.settled?'Spłacona':both(loan.tln,loan.cents)));
        if (!loan.settled && through===null) item.append(actionForLoan(loan));
        details.append(item);
      }
      row.append(details);
    }
    return row;
  }
  function focusSection(id) {
    $(id).focus({preventScroll:true});
    $(id).scrollIntoView({block:'start'});
  }
  function personSide(side,owed) {
    const section=el('div',null,'book-person-side');
    section.append(el('h3',owed?'Komu ma oddać?':'Od kogo ma dostać zwrot?'));
    if (!side.pairs.length) {
      section.append(el('p',owed?'Brak długu.':'Brak należności.','book-minor'));
      return section;
    }
    const list=el('ul');
    for (const pair of side.pairs) {
      const item=el('li');
      item.append(el('span',owed?pair.lender:pair.borrower),values(pair.tln,pair.cents));
      list.append(item);
    }
    section.append(list);
    return section;
  }
  function personRows(person,index) {
    const body=el('tbody'),row=el('tr',null,'book-person-row'),name=el('th');
    name.scope='row';
    row.append(name);
    for (const key of ['payable','receivable']) {
      const side=person[key],cell=el('td',null,'book-'+key);
      const label=el('span',$(key+'-label').textContent,'book-mobile-label');
      label.setAttribute('aria-hidden','true');
      cell.append(label,values(side.tln,side.cents));
      if (side.tln?.n===0n) cell.classList.add('book-zero');
      row.append(cell);
    }
    body.append(row);
    if (!person.payable.pairs.length && !person.receivable.pairs.length) {
      name.append(el('span',person.name),el('small','Rozliczono','book-paid'));
      return body;
    }
    const expanded=book().expanded;
    const details=el('tr',null,'book-person-details');
    details.id='book-counterparties-'+index;
    const cell=el('td');
    cell.colSpan=3;
    details.append(cell);
    body.append(details);
    const toggle=button(person.name,()=>open(details.hidden),person.name+' · szczegóły rozliczeń','book-person-name');
    toggle.setAttribute('aria-controls',details.id);
    name.append(toggle);
    function open(visible) {
      toggle.setAttribute('aria-expanded',String(visible));
      details.hidden=!visible;
      body.classList.toggle('book-open',visible);
      if (visible && !cell.firstChild) {
        const breakdown=el('div',null,'book-person-sides');
        breakdown.append(personSide(person.payable,true),personSide(person.receivable,false));
        cell.append(breakdown);
      }
      if (visible) expanded.add(person.name);
      else expanded.delete(person.name);
    }
    open(expanded.has(person.name));
    row.classList.add('book-expandable');
    row.addEventListener('click',e=>{
      if (!toggle.contains(e.target) && window.getSelection()?.isCollapsed) toggle.click();
    });
    return body;
  }
  function showPeople(view) {
    $('persons').hidden=$('to-persons').hidden=!view.people.length;
    $('persons-at').textContent=(through===null?'':'Po wpisie nr '+through+' · ')+$('at').textContent;
    $('persons-current').hidden=through===null;
    $('persons-help').hidden=!view.loans.some(l=>!l.settled);
    const table=$('persons-table');
    const rows=document.createDocumentFragment();
    view.people.forEach((person,i)=>rows.append(personRows(person,i)));
    table.replaceChildren(table.tHead,rows);
  }
  function showBalances(id) {
    through=id;
    const view=through===null?current:F.report(current.entries,context(),{through});
    $('current').hidden=through===null;
    $('balance-title').textContent=through===null?'Kto komu jest winien?':'Salda po wpisie nr '+id;
    const label=demo?'Przykład':view.quote.basis==='historical'?'Symulacja historyczna':'Wycena';
    $('at').textContent=[label,period(view.month),view.quote.anchor?'1 TLN = '+rate(view.quote):'brak kursu'].join(' · ');
    $('proof').textContent=proof(view.quote);
    $('pair-key').hidden=!view.loans.length;
    showPeople(view);
    const pairs=$('pairs'),total=$('total');
    pairs.replaceChildren();
    total.replaceChildren();
    total.hidden=!view.loans.length;
    const warnings=[];
    if (!view.loans.length) {
      const empty=el('div',null,'book-empty');
      empty.append(el('h3','Zacznij od pierwszej pożyczki'),
        el('p','Po jej dodaniu zobaczysz tu osobne salda dla każdej osoby.'));
      if (!demo) empty.append(button('Wypróbuj na przykładzie Oli',()=>switchBook(true)));
      pairs.append(empty);
    } else {
      total.append(el('span',view.loans.every(l=>l.settled)?'Wszystkie pożyczki spłacone':'Łącznie do oddania'),values(view.total.tln,view.total.cents));
      const list=el('ul');
      view.groups.forEach(group=>list.append(groupLine(group)));
      pairs.append(list);
      if (view.loans.some(l=>l.pending)) warnings.push('Do czasu uzupełnienia brakujących kursów nie ma pełnego salda. Pozostałe pożyczki rozliczamy osobno.');
      if (view.movements.some(m=>m.overpaid>0n)) warnings.push('W historii jest nadpłata. Sprawdź oznaczone wpisy.');
      if (!demo && view.movements.some(m=>m.month<registry.firstMonth)) warnings.push('Wpisy sprzed stycznia 2027 r. wykorzystują odczyty historyczne.');
      if (!demo && view.quote.basis==='effective' && view.quote.publishedOn && view.quote.publishedOn.slice(0,7)<C.addMonths(view.month,-1)) {
        warnings.push('Ostatnia publikacja w tej kopii pochodzi z '+day(view.quote.publishedOn)+'. Sprawdź, czy masz aktualną wersję danych.');
      }
    }
    $('warning').textContent=warnings.join(' ');
  }

  function line(m) {
    const r=m.loan.entry, payment=m.kind==='payment';
    const row=el('li',null,'book-line');
    row.dataset.entry=m.id;
    const direction=payment?who(r):r.lender+' → '+r.borrower;
    const person=el('div',null,'book-names');
    person.append(el('span',period(m.month)+' · nr '+m.id),el('strong',direction),
      el('small',payment?'Spłata pożyczki nr '+r.id:'Pożyczka'));
    if (m.note) person.append(el('span',m.note,'book-memo'));
    const transfer=values(m.delta,money(m));
    if (!m.delta) transfer.replaceChildren(el('strong',currency(money(m))),el('span','TLN w oczekiwaniu'));
    transfer.prepend(el('small','Przelew'));
    const after=values(m.tln,m.cents);
    after.prepend(el('small','Dług po wpisie'));
    const more=el('details');
    more.append(el('summary',m.reading.anchor?'1 TLN = '+rate(m.reading):'Brak odczytu'));
    more.append(el('p',proof(m.reading)));
    if (m.delta) {
      const applied=money(m)-(m.overpaid??0n);
      more.append(el('p',currency(applied)+' ÷ '+rate(m.reading)+' za TLN ≈ '+shortTLN(m.delta)+
        (payment && m.tln?.n===0n?' po wyrównaniu do pełnej spłaty.':'.')));
    }
    if (m.overpaid>0n) after.append(el('span','Nadpłata · '+currency(m.overpaid),'book-caution'));
    const actions=el('div',null,'book-line-actions');
    const label=' wpis nr '+m.id;
    actions.append(button('Salda po wpisie',()=>{
      showBalances(m.id);
      focusSection('balances');
    },'Salda po wpisie nr '+m.id,'book-link'),
    button('Edytuj',()=>{
      showBalances(null);
      setForm(m.kind,r.id,m);
      focusEntry();
    },'Edytuj'+label,'book-link'),
    button('Usuń',()=>remove(m),'Usuń'+label,'book-link'));
    row.append(person,transfer,after,more,actions);
    return row;
  }
  function drawHistory(showAll=false) {
    const filter=Number($('filter').value);
    const rows=current.movements.filter(m=>!filter||m.loan.entry.id===filter).reverse();
    $('history-help').textContent=rows.length ?
      'Od najnowszego przelewu. Saldo każdej pożyczki przeliczamy według kursu z miesiąca przelewu.' :
      'Tutaj pojawią się kolejne pożyczki i spłaty.';
    const limit=showAll?rows.length:visibleRows;
    $('lines').replaceChildren(...rows.slice(0,limit).map(line));
    $('more').hidden=rows.length<=limit;
    if (!$('more').hidden) $('more').textContent='Pokaż starsze wpisy ('+(rows.length-limit)+')';
    $('print-filter').textContent=filter?'Historia pożyczki nr '+filter:'Wszystkie pożyczki';
  }
  function render() {
    current=F.report(book().entries,context());
    $('own').setAttribute('aria-pressed',String(!demo));
    $('demo').setAttribute('aria-pressed',String(demo));
    $('sample').hidden=!demo;
    $('files').hidden=demo;
    $('undo').hidden=!book().undo;
    $('download').disabled=$('print').disabled=$('clear').disabled=!own.entries.length;
    const names=new Set(current.loans.flatMap(l=>[l.entry.lender,l.entry.borrower]));
    $('people').replaceChildren(...Array.from(names,n=>new Option(n,n)));
    const filter=$('filter').value;
    $('filter-label').hidden=current.loans.length<2;
    $('filter').replaceChildren(new Option('Wszystkie pożyczki',''),
      ...current.loans.map(l=>new Option(loanLabel(l.entry),l.entry.id)));
    if (current.loans.length>1 && current.loans.some(l=>String(l.entry.id)===filter)) $('filter').value=filter;
    showBalances(null);
    visibleRows=historyPageSize;
    drawHistory();
  }

  function storageNote(text,warning=false) {
    $('storage-info').textContent=text;
    $('storage-info').classList.toggle('book-error',warning);
  }
  function persistent(write) {
    try {
      if (localStorage.getItem(storageKey)!==loadedText) {
        storageNote('Zapis w przeglądarce zmienił się w innej karcie. Pobierz plik z tej karty przed odświeżeniem.',true);
        return false;
      }
      const text=write?F.encode(own.entries,ownContext()):null;
      if (write) localStorage.setItem(storageKey,text);
      else localStorage.removeItem(storageKey);
      loadedText=text;
      storageNote(write?'Twoją historię zapisano w tej przeglądarce.':'Wyłączono zapis. Historia pozostaje w otwartej karcie.');
      return true;
    } catch {
      storageNote('Nie można zmienić zapisu w tej przeglądarce. Zachowaj historię przyciskiem „Pobierz plik”.',true);
      return false;
    }
  }
  function storeIfEnabled() {
    if (!demo && $('remember').checked && !persistent(true)) $('remember').checked=false;
  }
  function restore() {
    try {
      const text=localStorage.getItem(storageKey);
      if (text!==null) {
        own.entries=F.decode(text,ownContext());
        loadedText=text;
        $('remember').checked=true;
        storageNote('Przywrócono historię z tej przeglądarki.');
      }
    } catch {
      storageNote('Nie udało się odczytać zapisu w przeglądarce. Możesz skorzystać z pliku z własną historią.',true);
    }
  }
  function change(entries,message,{strict=true,undo=false,sister=sisterMode}={}) {
    const next=F.report(entries,context(),{strict});
    const selected=book();
    selected.undo=undo?null:{entries:selected.entries,sister:sisterMode};
    selected.entries=next.entries;
    if (demo && sisterMode!==sister) {
      sisterMode=sister;
      updateAddress();
    }
    storeIfEnabled();
    $('filter').value='';
    render();
    setForm();
    msg(message);
  }
  function remove(m) {
    const count=m.kind==='loan'?m.loan.payments.length:0;
    const prompt='Usunąć wpis nr '+m.id+' ('+currency(money(m))+')'+
      (count?' wraz ze wszystkimi spłatami tej pożyczki ('+count+')?':'?');
    if (!confirm(prompt)) return;
    const next=current.entries.filter(r=>r.id!==m.id && r.loanId!==m.id);
    change(next,'Usunięto wpis nr '+m.id+'.',{strict:false});
  }
  function switchBook(value) {
    if (demo===value) return;
    demo=value;
    $('filter').value='';
    render();
    setForm(demo && current.loans.some(l=>!l.settled)?'payment':'loan');
    msg('');
    updateAddress();
  }
  function updateAddress() {
    // Tylko publiczny wariant przykładu trafia do adresu.
    try {
      const hash=demo?'#przyklad'+(sisterMode?'-osoby':'')+'='+share:'';
      window.history.replaceState(null,'',location.pathname+location.search+hash);
    } catch { /* Plik lokalny może blokować replaceState. */ }
  }
  $('form').addEventListener('submit',event=>{
    event.preventDefault();
    try {
      const rows=current.entries;
      const record={id:editing??nextId(rows),kind:mode,month:transactionMonth(),
        amount:F.amountText(C.parseAmount($('amount').value)),note:$('note').value};
      if (mode==='loan') {
        record.lender=$('lender').value;
        record.borrower=$('borrower').value;
      } else {
        record.loanId=chosen();
        if (!record.loanId) throw new Error('Najpierw wybierz pożyczkę.');
      }
      const next=editing===null?[...rows,record]:rows.map(r=>r.id===editing?record:r);
      const message=(editing!==null?'Zmieniono wpis':mode==='payment'?'Zapisano spłatę':'Dodano pożyczkę')+' nr '+record.id+'.';
      change(next,message);
      const saved=current.movements.find(m=>m.id===record.id);
      msg(message+' '+who(saved.loan.entry)+' · po wpisie '+both(saved.tln,saved.cents)+'.');
      if (window.matchMedia('(max-width:780px)').matches) $('balances').scrollIntoView({block:'start'});
    } catch(e) { error(e.message); }
  });
  $('new-loan').addEventListener('click',()=>{if(mode!=='loan') setForm('loan');});
  $('new-payment').addEventListener('click',()=>{if(mode!=='payment') setForm('payment');});
  $('cancel').addEventListener('click',()=>setForm());
  $('pay-all').addEventListener('click',()=>{
    try {
      const amount=fullPreview().fullRepaymentPLN;
      if (amount>0n) $('amount').value=F.amountText(amount);
      preview();
    } catch(e){ error(e.message); }
  });
  $('amount').addEventListener('input',preview);
  $('lender').addEventListener('input',()=>error(''));
  $('borrower').addEventListener('input',()=>error(''));
  $('loan-id').addEventListener('change',()=>{ $('amount').value=''; preview(); });
  $('stage').addEventListener('change',preview);
  $('filter').addEventListener('change',()=>{visibleRows=historyPageSize;drawHistory();});
  $('more').addEventListener('click',()=>{
    const prev=visibleRows;
    visibleRows+=historyPageSize;
    drawHistory();
    const firstNew=$('lines').children[prev];
    if(firstNew){firstNew.tabIndex=-1;firstNew.focus({preventScroll:true});}
  });
  $('current').addEventListener('click',()=>showBalances(null));
  $('to-persons').addEventListener('click',()=>focusSection('persons'));
  $('to-loans').addEventListener('click',()=>focusSection('balances'));
  $('persons-current').addEventListener('click',()=>{
    showBalances(null);
    focusSection('persons');
  });
  $('own').addEventListener('click',()=>switchBook(false));
  $('demo').addEventListener('click',()=>switchBook(true));
  $('reset-demo').addEventListener('click',()=>{
    if (!demo) return;
    change(F.example(share),'Wrócono do pierwszej spłaty Oli.',{sister:false});
    setForm('payment');
  });
  $('sister-demo').addEventListener('click',()=>{
    if (!demo) return;
    sample.expanded=new Set(['Ola']);
    change(F.sisterExample(share),'Po pierwszej spłacie Ola pożyczyła siostrze 5 200 zł.',{sister:true});
    setForm('payment',current.loans.at(-1).entry.id);
    focusSection('persons');
  });
  $('finish-demo').addEventListener('click',()=>{
    if (!demo) return;
    change(F.example(2000,true),'Pokazano historię z artykułu. Pierwszą wpłatę otrzymał brat.',{sister:false});
  });
  $('undo').addEventListener('click',()=>{
    const previous=book().undo;
    if (previous) change(previous.entries,'Cofnięto ostatnią zmianę.',{strict:false,undo:true,sister:previous.sister});
  });
  $('clear').addEventListener('click',()=>{
    if (!demo && confirm('Wyczyścić wszystkie własne pożyczki i spłaty? Możesz wcześniej pobrać plik.')) {
      change([],'Wyczyszczono rozliczenia.');
    }
  });
  $('remember').addEventListener('change',()=>{
    const checked=$('remember').checked;
    if (!checked && !confirm('Wyłączyć zapamiętywanie i usunąć zapisaną kopię z tej przeglądarki? Wpisy pozostaną w otwartej karcie.')) {
      $('remember').checked=true;
      return;
    }
    if (!persistent(checked)) $('remember').checked=!checked;
  });
  $('download').addEventListener('click',()=>{
    if (demo) return;
    const file=new Blob([F.encode(own.entries,ownContext())],{type:'application/json'});
    const url=URL.createObjectURL(file),link=el('a');
    link.href=url;
    link.download='Talent-rodzina-'+C.todayWarsaw().date+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
  $('upload').addEventListener('click',()=>{ if (!demo) $('file').click(); });
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0];
    $('file').value='';
    if (!file || demo) return;
    try {
      if (file.size>5000000) throw new Error('Wybierz plik rozliczeń o rozmiarze do 5 MB.');
      const next=F.decode(await file.text(),ownContext());
      if (demo) return;
      if (own.entries.length && !confirm('Zastąpić bieżącą historię zawartością pliku? Liczba wpisów w pliku: '+next.length+'.')) return;
      change(next,'Wczytano historię z pliku. Liczba wpisów: '+next.length+'.',{strict:false});
    } catch(e) {
      storageNote('Nie wczytano pliku. '+(e instanceof SyntaxError?'Wybierz plik JSON z tego kalkulatora.':e.message),true);
    }
  });
  $('print').addEventListener('click',()=>window.print());
  window.addEventListener('beforeprint',()=>drawHistory(true));
  window.addEventListener('afterprint',()=>drawHistory());
  // Po powrocie do pozostawionej karty uwzględnij ewentualną zmianę miesiąca.
  window.addEventListener('pageshow',refreshMonth);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMonth();});
  function refreshMonth(){
    if (demo || !current || current.month===C.todayWarsaw().month) return;
    const selectedMonth=picker.get(),previous=current.month;
    render();
    picker.set(selectedMonth===previous?C.todayWarsaw().month:selectedMonth,false);
    preview();
  }
  $('remember').checked=false;
  restore();
  render();
  setForm(demo?'payment':'loan',sisterMode?current.loans.at(-1).entry.id:null);
  if (sisterMode) focusSection('persons');
})();
