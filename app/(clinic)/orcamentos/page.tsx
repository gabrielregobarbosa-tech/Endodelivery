'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, Download, FileText, Plus, Share2, Trash2 } from 'lucide-react';
import Link from '@/components/nav-link';
import { api, sharePdf, type Patient, type Visit } from '@/components/api';
import { Button, Notice, Spinner, EmptyState } from '@/components/ui';
import { formatDate,localDate } from '@/components/date';
import { money } from '@/components/finance';
import { Odontogram, QuoteEditor } from '@/components/quote-editor';
import { SessionEditor } from '@/components/session-editor';
import { totalCents, type Quote, type QuoteLine } from '@/lib/quotes';
import './quotes.css';

type Data = {patient:string; quotes:Quote[]; people:Patient[]; error?:string};
type Plan = {quote:Quote; item:QuoteLine; previous?:Visit};

export default function Quotes() {
  const patientId = useSearchParams().get('patient_id') || '';
  return <Workspace key={patientId} patientId={patientId}/>;
}

function Workspace({patientId}:{patientId:string}) {
  const [data,setData] = useState<Data>();
  const [refresh,setRefresh] = useState(0);
  const [mode,setMode] = useState<'quotes'|'pending'>('quotes');
  const [editor,setEditor] = useState<'new'|Quote|null>(null);
  const [expanded,setExpanded] = useState('');
  const [plan,setPlan] = useState<Plan|null>(null);
  const [search,setSearch] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');

  useEffect(()=>{
    const abort = new AbortController();
    const options = { signal:abort.signal };
    Promise.all([
      api<{quotes:Quote[]}>('/api/quotes'+(patientId?'?patient_id='+encodeURIComponent(patientId):''),options),
      api<{patients:Patient[]}>('/api/patients',options),
    ]).then(([records,patients])=>{
      if (abort.signal.aborted) return;
      const people = patients.patients.filter(p=>!patientId || p.id===patientId);
      setData({patient:patientId ? people[0]?.name : '',people,quotes:records.quotes});
    }).catch(e=>{if(!abort.signal.aborted)setData({patient:'',quotes:[],people:[],error:e.message});});
    return ()=>abort.abort();
  },[patientId,refresh]);

  function reload(note:string) {
    setMessage(note); setError(''); setSearch(''); setData(undefined); setRefresh(n=>n+1);
  }
  function changeMode(view:'quotes'|'pending') {
    setMode(view); setMessage(''); setError(''); setSearch('');
  }
  async function mutate(quote:Quote,approve:boolean) {
    const question = approve ? 'Confirmar aprovação de '+money(totalCents(quote.items))+'? Os itens irão para Tratamentos a fazer. O orçamento ficará bloqueado para edição.' : 'Excluir este orçamento pendente?';
    if (!confirm(question)) return;
    setBusy(true);
    try {
      await api('/api/quotes',{method:approve?'PATCH':'DELETE',body:JSON.stringify({id:quote.id,revision:quote.revision})});
      setExpanded(''); setMode(approve?'pending':'quotes');
      reload(approve?'Orçamento aprovado. Os procedimentos estão disponíveis para iniciar.':'Orçamento excluído.');
    } catch (e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  async function exportQuote(quote: Quote,download:boolean) {
    setBusy(true); setError('');
    try {await sharePdf('/api/quotes/'+quote.id+'/pdf','Orcamento-'+quote.issued_on+'.pdf',download);}
    catch(e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }

  if (!data) return <Spinner/>;
  if (data.error) return <Notice>{data.error} <button onClick={()=>reload('')}>Tentar novamente</button></Notice>;
  if (editor) return <QuoteEditor quote={editor==='new'?undefined:editor} patients={data.people} patientId={patientId}
    cancel={()=>setEditor(null)} saved={id=>{setExpanded(id);setEditor(null);setMode('quotes');reload('Orçamento salvo.');window.scrollTo(0,0);}}/>;

  const tasks = data.quotes.filter(q=>q.approved_at).flatMap(quote=>quote.items.filter(item=>item.state==='pending').map(item=>({quote,item})));
  const matches = (value:string)=>value.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'));
  const shown = data.quotes.filter(q=>matches([q.patient_name,...q.items.map(i=>i.tooth+' '+i.description)].join(' ')));
  const queue = tasks.filter(({quote,item})=>matches([quote.patient_name,item.tooth,item.description].join(' ')));
  return <div className="page q-page">
    <Link className="ed-link" href={patientId?'/patients/'+patientId:'/documents'}><ChevronLeft size={17}/>{patientId?'Voltar à ficha':'Documentos'}</Link>
    <div className="ed-line">
      <div><h1>Orçamentos</h1>{data.patient && <p>{data.patient}</p>}</div>
      {data.people.length>0 && <Button onClick={()=>{setEditor('new');window.scrollTo(0,0);}}><Plus size={17}/>Novo orçamento</Button>}
    </div>
    <div className="q-tabs">
      <button aria-pressed={mode==='quotes'} onClick={()=>changeMode('quotes')}>Orçamentos</button>
      <button aria-pressed={mode==='pending'} onClick={()=>changeMode('pending')}>Tratamentos a fazer <b>{tasks.length}</b></button>
    </div>
    {data.quotes.length>0 && <input type="search" className="input" aria-label="Buscar orçamento ou tratamento" placeholder="Paciente, dente ou procedimento" value={search} onChange={e=>setSearch(e.target.value)}/>}
    {error && <Notice>{error}</Notice>}
    {message && <Notice kind="success">{message}</Notice>}
    {!data.people.length ? <EmptyState title="Cadastre um paciente" description="Vincule seus orçamentos a uma ficha." action={<Link className="ed-link" href="/patients">Abrir pacientes</Link>}/> :
      mode==='pending' ? queue.length ? queue.map(({quote,item})=>
        <article key={item.id} className="card q-task">
          <b>{item.tooth}</b>
          <div><h3>{quote.patient_name}</h3><p>{item.description}</p><small>{formatDate(quote.issued_on)} · {money(item.amount_cents)}</small></div>
          <Button size="sm" onClick={()=>setPlan({quote,item})}>Iniciar tratamento</Button>
        </article>) : <EmptyState title="Nenhum tratamento a fazer" description={search?'Confira a busca.':'Aqui aparecem os procedimentos aprovados que ainda não foram iniciados.'}/> :
      shown.length ? shown.map(quote=>{
        const open = expanded===quote.id;
        return <article key={quote.id} className="card q-panel">
          <button className="q-header" aria-expanded={open} onClick={()=>setExpanded(open?'':quote.id)}>
            <span><strong>{quote.patient_name}</strong><small>{formatDate(quote.issued_on)} · {quote.items.length} {quote.items.length===1?'item':'itens'}</small></span>
            <span><strong>{money(totalCents(quote.items))}</strong><small>{quote.approved_at?'Aprovado':'Aguardando aprovação'}</small></span>
          </button>
          {open && <>
            <Odontogram teeth={quote.items.map(item=>item.tooth)}/>
            <div>{quote.items.map(i=><div className="q-line" key={i.id}><b>{i.tooth}</b><div>{i.description}
              {quote.approved_at && <small>{i.state==='completed'?'Concluído':i.state==='ongoing'?'Em andamento':'A fazer'}</small>}</div>
              <strong>{money(i.amount_cents)}</strong></div>)}</div>
            {quote.valid_until && <p>Válido até {formatDate(quote.valid_until)}</p>}
            {quote.terms && <p className="q-terms">{quote.terms}</p>}
            <div className="q-actions">
              <Button size="sm" variant="secondary" disabled={busy} onClick={()=>exportQuote(quote,true)}><Download size={16}/>Baixar PDF</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={()=>exportQuote(quote,false)}><Share2 size={16}/>Compartilhar</Button>
              {!quote.approved_at && <>
                <button className="icon-button danger-text" aria-label="Excluir orçamento" disabled={busy} onClick={()=>mutate(quote,false)}><Trash2 size={17}/></button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={()=>{setEditor(quote);window.scrollTo(0,0);}}>Editar</Button>
                <Button size="sm" disabled={busy} onClick={()=>mutate(quote,true)}>Aprovar orçamento</Button>
              </>}
            </div>
            {quote.approved_at && <Link href={'/patients/'+quote.patient_id} className="ed-link">Abrir ficha do paciente</Link>}
          </>}
          {!open && <button className="ed-link" onClick={()=>setExpanded(quote.id)}>Ver orçamento</button>}
        </article>;
      }) : <EmptyState icon={<FileText/>} title="Nenhum orçamento" description={search?'Confira a busca.':'Crie uma proposta selecionando os dentes no odontograma.'}/>}
    {plan && <SessionEditor key={plan.previous?.id || plan.item.id} patientId={plan.quote.patient_id} date={localDate()}
      plan={plan.item} previous={plan.previous}
      close={()=>{setPlan(null); if(plan.previous)reload('Sessão salva. Continue pela ficha do paciente.');}}
      saved={(visit,add)=>{
        if(add) setPlan({...plan,previous:visit});
        else {setPlan(null);reload(visit.completion==='completed'?'Tratamento concluído e registrado na ficha.':'Sessão registrada. Continue pela ficha do paciente.');}
      }}/>}
  </div>;
}
