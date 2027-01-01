// Adapter DOM; wspólny wybór miesiąca działa również na stronie głównej.
(() => {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = require('./kalkulator_core.js');
    return;
  }
  const C = window.TalentCalc;
  if (!C) return;
  const $ = id => document.getElementById(id);
  const monthNames = new Intl.DateTimeFormat('pl-PL', {month:'long', timeZone:'UTC'});
  const monthLabel = m => m ? `${monthNames.format(new Date(Date.UTC(2000, Number(m.slice(5))-1)))} ${m.slice(0,4)}` : '—';
  const dateLabel = d => d.split('-').reverse().join('.');
  function monthPicker(id, first, initial, changed=()=>{}) {
    const fieldset=$(id), [year, month]=fieldset.querySelectorAll('select');
    const todayButton=fieldset.querySelector('[data-today]');
    function options(el, title, values, label=v=>v) {
      el.replaceChildren(new Option(title,''),...values.map(v=>new Option(label(v),v)));
      el.disabled=values.length===0;
    }
    function years(selectedYear) {
      const now=C.todayWarsaw().month;
      const list=Array.from({length:Math.max(0,Number(now.slice(0,4))-Number(first.slice(0,4))+1)},(_,i)=>String(Number(now.slice(0,4))-i));
      options(year,'Rok',list);
      if(list.includes(selectedYear)) year.value=selectedYear;
    }
    function selectMonths(selectedMonth) {
      const now=C.todayWarsaw().month;
      const list=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).filter(v=>`${year.value}-${v}`>=first && `${year.value}-${v}`<=now);
      options(month,'Miesiąc',year.value?list:[],v=>monthNames.format(new Date(Date.UTC(2000,Number(v)-1))));
      if(list.includes(selectedMonth)) month.value=selectedMonth;
    }
    const picker={
      get:()=>year.value&&month.value?`${year.value}-${month.value}`:'',
      set:(period,notify=true)=>{
        years(period?.slice(0,4)); selectMonths(period?.slice(5));
        if(notify) changed();
      }
    };
    year.addEventListener('change',()=>{selectMonths(month.value);changed();});
    month.addEventListener('change',changed);
    todayButton.addEventListener('click',()=>picker.set(C.todayWarsaw().month));
    picker.set(initial,false);
    return picker;
  }
  window.TalentMonthPicker=monthPicker;

  const form=$('contract-form');
  if(!form) return;
  const rawRates=JSON.parse($('contract-rates').textContent);
  const registry=JSON.parse($('talent-effective-data').textContent);
  const rates=C.withEffectiveRates(rawRates,registry);
  const market=JSON.parse($('contract-market-3m').textContent);
  const first=Object.keys(rates).sort()[0];
  const asOf=()=>C.todayWarsaw().month;
  const last=()=>C.latestMonth(rates,asOf());
  if(!first||!last()) { $('contract-status').textContent='Brak danych do kalkulatora.';return; }
  const previous=(month,offset)=>{ const p=C.addMonths(month,-offset);return p<first?first:p; };
  const cur=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN',useGrouping:'always'});
  const rateFormat=new Intl.NumberFormat('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:5});
  const percent=new Intl.NumberFormat('pl-PL',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
  const status=$('contract-status');
  const buttons=[...form.querySelectorAll('[data-contract-mode]')];
  let mode='invoice', payments=[], editing=null;
  function currency(cents) {
    if(cents===null||cents===undefined) return '—';
    if(cents<0n) return '−'+currency(-cents);
    const fraction=String(cents%100n).padStart(2,'0');
    return cur.formatToParts(cents/100n).map(p=>p.type==='fraction'?fraction:p.value).join('');
  }
  function amountText(cents) { return String(cents/100n)+','+String(cents%100n).padStart(2,'0'); }
  function talent(v) { return v==null?'—':C.formatTLN(v,4)+' TLN'; }
  const rateText=a=>a==null?'—':rateFormat.format(a/100000)+' zł/TLN';
  const effective=m=>C.announcedRate(rates,m);
  const knownPublication=m=>(registry.publications||[]).filter(p=>p.observationMonth===m&&p.publishedOn<=C.todayWarsaw().date).at(-1);
  function rateInfo(r){
    if(!r?.month||r?.anchor==null)return '—';
    const p=r.month>=registry.firstMonth?(r.observationMonth&&r.publishedOn?r:effective(r.month)):knownPublication(r.month);
    return r.month>=registry.firstMonth?
      `kurs na ${monthLabel(r.month)} · ${rateText(r.anchor)}${p?` (odczyt za ${monthLabel(p.observationMonth)}, ogłoszony ${dateLabel(p.publishedOn)})`:''}`:
      `historyczny odczyt za ${monthLabel(r.month)} · ${rateText(r.anchor)}${p?` (ogłoszony ${dateLabel(p.publishedOn)})`:''}`;
  }
  function periodInfo(a,b=a){
    if(b<registry.firstMonth)return 'Symulacja historyczna według odczytów za wybrane miesiące (nie według dat ich ogłoszenia).';
    if(a<registry.firstMonth)return 'Okres mieszany: do grudnia 2026 rekonstrukcja historyczna, od stycznia 2027 kurs obowiązujący przez cały miesiąc.';
    return 'Kursy obowiązujące w wybranych miesiącach od stycznia 2027; wartości nie zmieniają się w trakcie miesiąca.';
  }

  const irr=(v)=>v==null?'— (brak pełnego harmonogramu)':percent.format(v);
  function output(id,text) { $(id).textContent=text; }
  function todayInfo() { return `Dziś: ${dateLabel(C.todayWarsaw().date)}.`; }
  function previewInfo(substitutions=[]) {
    const unique=[...new Map(substitutions.map(s=>[s.requestedMonth,s])).values()];
    return 'Podgląd poglądowy — według ostatniego opublikowanego odczytu za wcześniejszy miesiąc. '+unique.map(s=>`Za ${monthLabel(s.requestedMonth)} użyto w podglądzie ${rateInfo(s)}`).join('; ')+'.';
  }
  function awaiting(month) { return month<registry.firstMonth?`Brak historycznego odczytu za ${monthLabel(month)}.`:`Brak udokumentowanego kursu rozliczeniowego na ${monthLabel(month)}.`; }
  function fail(e) { status.textContent=e.message; }
  function clearStatus() { status.textContent=''; }
  function rows(bodyId, records, values, numbered=true) {
    const body=$(bodyId); body.replaceChildren();
    records.forEach((row,i)=>{
      const tr=body.insertRow();
      if(numbered) { const th=document.createElement('th');th.scope='row';th.textContent=String(i+1);tr.append(th); }
      for(const value of values(row,i)) {
        const td=tr.insertCell();
        if(value instanceof Node) td.append(value); else td.textContent=value;
        if(typeof value==='string' && value.length>22) td.classList.add('status-cell');
      }
    });
  }
  function readAmount(id) { return C.parseAmount($(id).value); }
  function validMonth(picker) { const p=picker.get();if(!p)throw new Error('Wybierz rok i miesiąc.');return p; }
  function hideInvoice(){ $('contract-result').hidden=true;clearStatus(); }
  function hideArchive(){ $('contract-loan-result').hidden=true;clearStatus(); }
  const issue=monthPicker('contract-issued',first,previous(last(),12),hideInvoice);
  const paid=monthPicker('contract-paid',first,asOf(),hideInvoice);
  const disbursed=monthPicker('contract-disbursed',first,previous(last(),120),hideArchive);
  const archiveEnd=monthPicker('contract-archive-end',first,last(),hideArchive);
  const start=monthPicker('ledger-start',first,last(),refreshLedger);
  const valuation=monthPicker('ledger-valuation',first,asOf(),refreshLedger);
  const paymentMonth=monthPicker('ledger-payment-month',first,asOf(),refreshPreview);
  output('contract-range',`Odczyty historyczne od ${monthLabel(first)}; od stycznia 2027 stosujemy miesięczny kurs rozliczeniowy.`);
  const lastPublished=(registry.publications||[]).map(p=>p.publishedOn).filter(d=>d<=C.todayWarsaw().date).sort().at(-1);
  output('contract-publication-status',`Stan publikacji: ${lastPublished?dateLabel(lastPublished):'brak potwierdzonej daty'} · przed rozliczeniem odśwież stronę.`);

  function showInvoice() {
    clearStatus();$('contract-result').hidden=true;
    try {
      const amount=readAmount('contract-invoice-amount'), a=validMonth(issue),b=validMonth(paid);
      const row=C.calculateInvoice(rates,amount,a,b,{asOf:asOf(),preview:true});
      const preview=row.status==='preview';
      output('contract-invoice-meta',`${todayInfo()} Symulacja za ${monthLabel(a)} → ${monthLabel(b)}. ${periodInfo(a,b)} ${preview?[row.from,row.to].filter(r=>r?.status==='preview').map(r=>awaiting(r.requestedMonth)).join(' ')+' '+previewInfo([row.from,row.to].filter(r=>r?.status==='preview')):row.status!=='known'?'Brak pełnych odczytów.':''}`);
      output('contract-nominal',currency(row.nominal));output('contract-cpi',currency(row.cpi));output('contract-talent',currency(row.talent));
      output('contract-talent-readings',row.talent==null?'Brak odczytu potrzebnego do przeliczenia.':`Podstawa rozliczenia: ${rateInfo(row.from)} → ${rateInfo(row.to)}.`);
      // Ten sam wynik w groszach co na karcie. Formatowanie nie przelicza płatności.
      const equation=(key,scale,total)=>total==null?'Brak danych':
        `${currency(row.nominal)} × ${rateFormat.format(row.to[key]/scale)} ÷ ${rateFormat.format(row.from[key]/scale)} ≈ ${currency(total)}`;
      output('invoice-proof-tln','TLN · '+equation('anchor',100000,row.talent));
      output('invoice-proof-cpi','CPI · '+equation('price',1000,row.cpi));
      const bond=C.bondValue(market,amount,a,b);
      output('contract-bond',currency(bond.total));
      output('contract-bond-details',bond.missing?`Brak stopy 3M za ${monthLabel(bond.missing)}.`:`${bond.days} dni. ${bond.annualRate==null?'':`Średnie roczne oprocentowanie ${Number(bond.annualRate).toLocaleString('pl-PL',{maximumFractionDigits:2})}%. `}Odsetki: ${currency(bond.interest)}.`);
      $('contract-result').hidden=false;
    } catch(e){ fail(e); }
  }
  $('contract-calculate').addEventListener('click',showInvoice);
  for(const id of ['contract-issued','contract-paid']) $(id).querySelector('[data-today]').addEventListener('click',showInvoice);
  $('invoice-latest').addEventListener('click',()=>{
    if(!issue.get()||issue.get()>last()) { status.textContent='Miesiąc wystawienia musi mieć dostępny odczyt nie późniejszy niż ostatnia kotwica.';return; }
    paid.set(last());showInvoice();
  });
  $('contract-invoice-amount').addEventListener('input',hideInvoice);

  function showArchive() {
    clearStatus();$('contract-loan-result').hidden=true;
    try {
      const amount=readAmount('contract-archive-amount'),a=validMonth(disbursed),b=validMonth(archiveEnd);
      const count=Number($('contract-loan-count').value);
      if(!Number.isSafeInteger(count)||count<=0)throw new Error('Podaj dodatnią całkowitą liczbę rat.');
      const annualRate=C.parseRate($('contract-loan-rate').value);
      const result=C.archivalLoan(rates,amount,a,b,count,annualRate,{asOf:asOf()});
      output('contract-archive-meta',`${todayInfo()} Okres: ${monthLabel(a)} – ${monthLabel(b)}; ${count} rat. ${periodInfo(a,b)} ${result.complete?(b<registry.firstMonth?'Pełna symulacja historyczna.':'Pełna symulacja.'):'Symulacja niepełna. '+(b===asOf()&&C.reading(rates,b,{asOf:asOf()}).status!=='known'?awaiting(b):'Nie wszystkie odczyty są dostępne.')}`);
      output('contract-loan-amount',currency(result.complete?result.talentTotal:result.talentKnownTotal));
      output('contract-loan-total-label',result.complete?'Łączna suma rat':`Suma znanych rat (${result.knownCount} z ${count})`);
      output('contract-fixed-amount',currency(result.fixedTotal));
      output('contract-fixed-interest',`Koszt odsetek: ${currency(result.fixedTotal-amount)}`);
      output('contract-talent-irr','IRR: '+irr(result.complete?result.talentIRR:null));
      output('contract-fixed-irr','IRR: '+irr(result.complete?result.fixedIRR:null));
      output('contract-fixed-comparable',result.complete?`Różnica sum TLN − stała: ${currency(result.difference)}. Zmiana kwoty nominalnej przy TLN: ${currency(result.talentTotal-amount)}.`:'Nie porównujemy niepełnej sumy TLN z pełną sumą stałą; IRR niepełnej symulacji nie jest wyliczane.');
      rows('contract-loan-rows', result.rows, row=>[monthLabel(row.month),row.status==='known'&&row.month>=registry.firstMonth?rateInfo(C.reading(rates,row.month,{asOf:asOf()})):rateText(row.anchor),row.status==='known'?currency(row.installment):row.status==='future'?'Rata przyszła':row.status==='blocked'?'Brak odczytu wypłaty':'Brak odczytu']);
      rows('contract-fixed-rows', result.fixedRows, row=>[monthLabel(row.month),currency(row.interest),currency(row.installment),currency(row.balance)]);
      $('contract-loan-result').hidden=false;
    }catch(e){fail(e);}
  }
  $('contract-archive-calculate').addEventListener('click',showArchive);
  for(const id of ['contract-disbursed','contract-archive-end']) $(id).querySelector('[data-today]').addEventListener('click',showArchive);
  $('archive-latest').addEventListener('click',()=>{archiveEnd.set(last());showArchive();});
  for(const id of ['contract-archive-amount','contract-loan-rate','contract-loan-count']) $(id).addEventListener('input',hideArchive);

  function appendText(parent,text,warning=false) {
    const p=document.createElement('p');p.textContent=text;if(warning)p.classList.add('result-warning');parent.append(p);
  }
  function detailList(parent,values) {
    const list=document.createElement('dl');
    for(const [label,value] of values){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;list.append(dt,dd);}
    parent.append(list);
  }
  function renderLedger(result,period) {
    const wrap=$('ledger-summary');wrap.replaceChildren();
    const historical=start.get()<registry.firstMonth;
    appendText(wrap,`${todayInfo()} Wybrany miesiąc wyceny: ${monthLabel(period)}. ${periodInfo(start.get(),period)}`);
    detailList(wrap,[['Kapitał TLN',talent(result.initialTLN)],['Suma faktycznie wpisanych wpłat',currency(result.paymentsTotal)]]);
    if(result.complete){
      detailList(wrap,[[historical?'Saldo według symulacji':'Pozostałe saldo',talent(result.balanceTLN)],['Wycena PLN',currency(result.balancePLN)],['Podstawa rozliczenia',rateInfo(result.valuationReading)],['Łączna kwota przy spłacie reszty według tego odczytu',currency(result.paymentsTotal+result.balancePLN)]]);
    } else {
      appendText(wrap,`${result.pendingCount?'Nierozliczone wpłaty: '+result.pendingCount+'. ':''}${result.balanceTLN!=null?'Brakuje ostatecznej wyceny PLN.':'Saldo ostateczne nie jest dostępne.'}`,true);
      if(result.opening?.status==='missing') appendText(wrap,'Brak odczytu za miesiąc wypłaty: kapitał TLN i zweryfikowane saldo nie są jeszcze znane.',true);
      if(result.valuationReading?.status==='missing') appendText(wrap,awaiting(period));
      if(result.knownBalanceTLN!=null&&result.initialTLN!=null) detailList(wrap,[[(historical?'Saldo według dostępnych danych historycznych':'Ostatnie zweryfikowane saldo')+' (liczba wpłat: '+result.knownPaymentsCount+')',talent(result.knownBalanceTLN)],['Wycena według '+monthLabel(result.knownBalanceMonth),currency(result.knownBalancePLN)]]);
      if(result.preview&&result.preview.balancePLN!=null) {
        appendText(wrap,previewInfo(result.preview.substitutions),true);
        detailList(wrap,[['Poglądowe saldo TLN',talent(result.preview.balanceTLN)],['Poglądowa wycena PLN',currency(result.preview.balancePLN)],['Poglądowa łączna kwota przy spłacie reszty według tego odczytu',currency(result.paymentsTotal+result.preview.balancePLN)]]);
      }
    }
    const rowControls=(index)=>{
      const span=document.createElement('span');
      for(const [label,action] of [['Edytuj',()=>editPayment(index)],['Usuń',()=>removePayment(index)]]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.setAttribute('aria-label',`${label} wpłatę ${currency(payments[index].amount)} za ${monthLabel(payments[index].month)}`);button.addEventListener('click',action);span.append(button);
      }
      return span;
    };
    rows('ledger-rows',result.rows,row=>{
      const state=row.status==='known'?rateInfo(row.reading):row.status==='blocked'?'Nierozliczona — wcześniejsza wpłata':row.month<registry.firstMonth?'Brak historycznego odczytu':'Brak udokumentowanego kursu';
      const tl=row.status==='known'?talent(row.appliedTLN??row.paymentTLN):'—';
      const extra=row.overpaidPLN>0n?` · nadwyżka: ${currency(row.overpaidPLN)}`:'';
      return [monthLabel(row.month),currency(row.amount),state+extra,tl,row.status==='known'?talent(row.balanceTLN):'—',rowControls(row.inputIndex)];
    },false);
    $('ledger-empty').hidden=payments.length>0;
  }
  function refreshLedger() {
    if(mode!=='ledger')return;
    clearStatus();
    const wrap=$('ledger-summary');wrap.replaceChildren();
    try{
      const amount=readAmount('ledger-principal'),m0=validMonth(start),period=validMonth(valuation);
      const result=C.ledger(rates,amount,m0,payments,period,{asOf:asOf(),preview:true});
      renderLedger(result,period);
    }catch(e) {
      if($('ledger-principal').value.trim()) appendText(wrap,e.message,true);
      // Historia wejściowa pozostaje widoczna nawet przy błędzie wyceny.
      rows('ledger-rows',payments,(p,i)=>{
        const buttons=document.createElement('span');
        for(const [label,fn] of [['Edytuj',()=>editPayment(i)],['Usuń',()=>removePayment(i)]]) {
          const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.addEventListener('click',fn);buttons.append(btn);
        }
        return [monthLabel(p.month),currency(p.amount),'Nie rozliczono','—','—',buttons];
      },false);
      $('ledger-empty').hidden=payments.length>0;
    }
    refreshPreview();
  }
  function precedingPayments(month) {
    return payments.filter((payment,i)=>i!==editing&&(payment.month<month||(payment.month===month&&(editing===null||i<editing))));
  }
  function paymentPreview(amount,month,value) {
    return C.previewPayment(rates,amount,validMonth(start),precedingPayments(month),{month,amount:value},{asOf:asOf(),preview:true});
  }
  function refreshPreview(){
    if(mode!=='ledger')return;
    const node=$('ledger-preview');node.replaceChildren();
    $('ledger-save').disabled=true;$('ledger-full').disabled=true;
    try{
      const amount=readAmount('ledger-principal'),month=validMonth(paymentMonth);
      const raw=$('ledger-payment-amount').value.trim(),v=raw?C.parseAmount(raw):0n;
      const result=paymentPreview(amount,month,v);
      appendText(node,`${todayInfo()} Miesiąc wpłaty: ${monthLabel(month)}. ${periodInfo(start.get(),month)} ${result.status==='known'?'Podstawa rozliczenia: '+rateInfo(result.reading)+'.':result.reading?.status==='known'?'Podstawa rozliczenia: '+rateInfo(result.reading)+'. Brak pełnego wcześniejszego rozliczenia.':awaiting(month)}`);
      appendText(node,'Podgląd przed zapisem; późniejsze wpłaty przeliczą się po zapisie.');
      if(result.status==='preview') appendText(node,previewInfo(result.estimate?.substitutions),true);
      if(result.status!=='known'&&result.status!=='preview')appendText(node,'Brak udokumentowanej wyceny. Wpłatę można zapisać jako nierozliczoną, bez nadawania jej pozornego kursu.',true);
      if(result.beforeTLN!=null&&result.beforePLN!=null)detailList(node,[['Saldo przed wpłatą',talent(result.beforeTLN)+' · '+currency(result.beforePLN)],['Wpłata odpowiada',talent(result.paymentTLN)],['Saldo po wpłacie',talent(result.afterTLN)+' · '+currency(result.afterPLN)],['Nadwyżka',currency(result.overpaidPLN)]]);
      if(result.status==='preview'&&result.knownLedger?.knownBalanceTLN!=null&&result.knownLedger?.initialTLN!=null)detailList(node,[[start.get()<registry.firstMonth?'Saldo według dostępnych danych historycznych':'Ostatnie zweryfikowane saldo',talent(result.knownLedger.knownBalanceTLN)],['Wycena za '+monthLabel(result.knownLedger.knownBalanceMonth),currency(result.knownLedger.knownBalancePLN)]]);
      const paidTotal=payments.reduce((sum,p)=>sum+p.amount,0n);
      detailList(node,[['Suma już wpisanych wpłat',currency(paidTotal)]]);
      if(editing===null&&payments.every(p=>p.month<=month)&&result.afterPLN!=null&&v>0n)detailList(node,[[ (result.status==='preview'?'Poglądowa łączna kwota':'Łączna kwota')+' przy tej wpłacie i spłacie reszty według tego odczytu',currency(paidTotal+v+result.afterPLN) ]]);
      const full=result.fullRepaymentPLN??result.beforePLN;
      $('ledger-full').disabled=full==null||full<=0n;
      $('ledger-save').disabled=v<=0n||month<start.get()||month>asOf();
    }catch(e){if($('ledger-principal').value.trim()||$('ledger-payment-amount').value.trim())appendText(node,e.message,true);}
  }
  function clearPayment(){
    editing=null;$('ledger-payment-amount').value='';paymentMonth.set(asOf(),false);
    output('ledger-save','Zapisz wpłatę');$('ledger-cancel').hidden=true;
  }
  function editPayment(index){
    const row=payments[index];if(!row)return;
    editing=index;paymentMonth.set(row.month,false);$('ledger-payment-amount').value=amountText(row.amount);
    output('ledger-save','Zapisz zmiany');$('ledger-cancel').hidden=false;refreshPreview();$('ledger-payment-amount').focus();
  }
  function removePayment(index){
    payments.splice(index,1);
    if(editing===index)clearPayment();else if(editing!=null&&editing>index)editing--;
    refreshLedger();status.textContent='Usunięto wpłatę.';
  }
  $('ledger-save').addEventListener('click',()=>{
    try{
      const principal=readAmount('ledger-principal'),month=validMonth(paymentMonth),amount=readAmount('ledger-payment-amount');
      const candidate={month,amount};
      const next=payments.slice();if(editing==null)next.push(candidate);else next[editing]=candidate;
      const latest=next.reduce((max,p)=>p.month>max?p.month:max,start.get());
      const useVal=valuation.get()>latest?valuation.get():latest;
      const checked=C.ledger(rates,principal,validMonth(start),next,useVal,{asOf:asOf()}); // pełna walidacja przed zapisem
      payments=next;
      if(valuation.get()<latest)valuation.set(latest,false);
      clearPayment();refreshLedger();status.textContent=checked.pendingCount?'Zapisano wpłatę. W historii są nierozliczone wpłaty; właściwą podstawą jest odczyt lub kurs obowiązujący dla miesiąca każdej wpłaty.':'Zapisano wpłatę.';
    }catch(e){fail(e);}
  });
  $('ledger-cancel').addEventListener('click',()=>{clearPayment();refreshPreview();});
  $('ledger-full').addEventListener('click',()=>{
    try{
      const principal=readAmount('ledger-principal'),month=validMonth(paymentMonth);
      const result=paymentPreview(principal,month,0n);
      const full=result.fullRepaymentPLN??result.beforePLN;
      if(full==null||full<=0n)throw new Error('Brak dodatniego salda do spłaty.');
      $('ledger-payment-amount').value=amountText(full);refreshPreview();
      status.textContent=result.status==='preview'?'Wpisana kwota spłaty całości jest tylko poglądowa — brak udokumentowanej podstawy dla miesiąca wpłaty.':'Wpisana kwota odpowiada saldu przy wybranym odczycie, z wyrównaniem groszowym.';
    }catch(e){fail(e);}
  });
  $('ledger-latest').addEventListener('click',()=>{
    if(payments.some(p=>p.month>last())||start.get()>last()){
      status.textContent='Nie można wycenić historii przed ostatnią wpłatą. Podgląd według ostatniego odczytu jest oznaczony oddzielnie przy saldzie.';return;
    }
    valuation.set(last());refreshLedger();
  });
  $('contract-ledger-calculate').addEventListener('click',refreshLedger);
  $('ledger-principal').addEventListener('input',refreshLedger);
  $('ledger-payment-amount').addEventListener('input',refreshPreview);

  const hashModes={'#faktura':'invoice','#pozyczka':'archive','#pozyczki-archiwalne':'archive','#rozliczenie-pozyczki':'ledger'};
  const modeHashes={invoice:'#faktura',archive:'#pozyczki-archiwalne',ledger:'#rozliczenie-pozyczki'};
  function setMode(next,updateHash=false) {
    mode=next;clearStatus();
    for(const b of buttons){
      const on=b.dataset.contractMode===mode;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;
      $(b.getAttribute('aria-controls')).hidden=!on;
    }
    if(updateHash)history.replaceState(null,'',modeHashes[mode]);
    if(mode==='ledger')refreshLedger();
  }
  for(const b of buttons) {
    b.addEventListener('click',()=>setMode(b.dataset.contractMode,true));
    b.addEventListener('keydown',e=>{
      const index=buttons.indexOf(b);
      const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowRight'?(index+1)%buttons.length:e.key==='ArrowLeft'?(index+buttons.length-1)%buttons.length:null;
      if(next!=null){e.preventDefault();buttons[next].focus();setMode(buttons[next].dataset.contractMode,true);}
    });
  }
  $('contract-calculate').disabled=false;$('contract-archive-calculate').disabled=false;
  setMode(hashModes[location.hash]||'invoice');
  window.addEventListener('hashchange',()=>setMode(hashModes[location.hash]||'invoice'));
})();
