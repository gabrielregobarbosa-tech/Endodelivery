'use client';

import { useEffect, useState } from 'react';
import { Building2, Calendar, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Plus, Users, Wallet, CircleCheck } from 'lucide-react';
import Link from '@/components/nav-link';
import { api, type Appointment, type Patient } from '@/components/api';
import { localDate } from '@/components/date';
import { Revenue, Tooth, usePrivacy } from '@/components/finance';
import { Modal, Notice, Spinner } from '@/components/ui';
import type { Charge } from '@/lib/finance';

type Overview = { name:string; entries:Charge[]; appointments:Appointment[]; patients:number; teeth:number };
const labels = { scheduled:'Agendado', in_progress:'Em atendimento', completed:'Concluído', cancelled:'Cancelado' };
const asDate = (iso:string) => new Date(iso+'T12:00:00');
function offset(iso:string,n:number) {
  const day = asDate(iso);
  day.setDate(day.getDate()+n);
  return localDate(day);
}

function NewCase({ date }: { date:string }) {
  const [people,setPeople] = useState<Patient[]>();
  const [error,setError] = useState('');
  const [query,setQuery] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    api<{patients:Patient[]}>('/api/patients',{signal:abort.signal})
      .then(data => setPeople(data.patients))
      .catch(e => { if (!abort.signal.aborted) setError(e.message); });
    return () => abort.abort();
  },[]);
  const shown = people?.filter(p => p.name.toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="ed-ledger">
    <Link className="ed-link" href={'/patients?novo='+date}><Plus size={18}/>Cadastrar novo paciente</Link>
    <input type="search" className="input" placeholder="Buscar paciente cadastrado" aria-label="Buscar paciente cadastrado" value={query} onChange={e=>setQuery(e.target.value)} />
    {error ? <Notice>{error}</Notice> : !shown ? <Spinner/> : !shown.length ? <p>Nenhum paciente encontrado.</p> :
      shown.map(p=><Link className="ed-row" key={p.id} href={'/patients/'+p.id+'?novo='+date}>
        <span><strong>{p.name}</strong><small>Novo atendimento</small></span><ChevronRight size={18}/>
      </Link>)}
  </div>;
}

export default function Home() {
  const [date,setDate] = useState(() => localDate());
  const month = date.slice(0,7);
  const [result,setResult] = useState<{month:string; content?:Overview; error?:string}>();
  const [dialog,setDialog] = useState<'new'|'clinics'|'active'|'completed'|Appointment|null>(null);
  const privacy = usePrivacy();
  useEffect(() => {
    const abort = new AbortController();
    api<Overview>('/api/finance?overview=1&month='+month,{signal:abort.signal})
      .then(content => setResult({month,content}))
      .catch(e => { if (!abort.signal.aborted) setResult({month,error:e.message}); });
    return () => abort.abort();
  }, [month]);

  if (!result || result.month !== month) return <Spinner/>;
  if (!result.content) return <Notice>{result.error} <button className="ed-link" onClick={()=>location.reload()}>Tentar novamente</button></Notice>;
  const data = result.content;
  const day = asDate(date);
  const week = Array.from({length:7},(_,i)=>offset(date,i-day.getDay()));
  const today = date === localDate();
  const selected = data.appointments.filter(a=>a.date===date);
  const featured = selected.find(a=>a.status==='in_progress') || selected.find(a=>a.status==='scheduled') || selected[0];
  const active = data.appointments.filter(a=>a.status==='in_progress');
  const completed = data.appointments.filter(a=>a.status==='completed');
  const clinics = [...new Set([...data.appointments,...data.entries].map(a=>a.clinic.trim()).filter(Boolean))].sort();
  const agenda = '/agenda?date='+date;
  const first = data.name.replace(/^dr[aª]?\.?\s+/i,'').trim().split(/\s+/)[0] || data.name;
  function row(a:Appointment) {
    return <button key={a.id} className={'ed-row '+(featured===a?'ed-feature':'')} onClick={()=>setDialog(a)}>
      <time>{a.time}</time>
      <span><strong>{a.patient_name || 'Sem paciente vinculado'}</strong><span>{a.procedure}</span>
      <small>{a.clinic} · {a.date!==date ? a.date.slice(5).split('-').reverse().join('/') : labels[a.status]}</small></span>
      <ChevronRight size={18}/>
    </button>;
  }
  return <div className="ed-home">
    <div className="ed-welcome">
      <label className="ed-date"><Calendar size={18}/><span>{day.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:day.getFullYear()===new Date().getFullYear()?undefined:'numeric'})}</span><ChevronDown size={16}/>
        <input type="date" aria-label="Selecionar data" min="1900-01-01" max="2100-12-31" value={date} onChange={e=>{if(e.target.value && e.target.validity.valid)setDate(e.target.value);}}/>
      </label>
      <div><h1>Olá, {first}!</h1><p>Veja como está sua rotina clínica.</p></div>
    </div>
    <div className="ed-dashboard">
      <div>
        <Revenue month={month} entries={data.entries} {...privacy}/>
        <div className="ed-shortcuts">
          <button onClick={()=>setDialog('new')}><span><Plus/></span>Novo caso</button>
          <Link href={agenda}><span><Calendar/></span>Agenda</Link>
          <Link href={'/finance?month='+month}><span><Wallet/></span>Financeiro</Link>
          <button onClick={()=>setDialog('clinics')}><span><Building2/></span>Clínicas</button>
        </div>
      </div>
      <section className="ed-day card">
        <div className="ed-line"><h2>{today?'Agenda de hoje':'Agenda de '+date.slice(5).split('-').reverse().join('/')}</h2>
          <Link className="ed-link" href={agenda}>Ver agenda<ChevronRight size={17}/></Link>
        </div>
        <div className="ed-week">
          <button aria-label="Semana anterior" onClick={()=>setDate(offset(date,-7))}><ChevronLeft/></button>
          {week.map((iso,i)=><button aria-pressed={iso===date} key={iso} onClick={()=>setDate(iso)} className={data.appointments.some(a=>a.date===iso)?'ed-dot':iso.slice(0,7)!==month?'ed-other':''}>
            {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][i]}<b>{Number(iso.slice(-2))}</b></button>)}
          <button aria-label="Semana seguinte" onClick={()=>setDate(offset(date,7))}><ChevronRight/></button>
        </div>
        <div className="ed-visits">{selected.length?selected.map(row):<div className="ed-empty">
          <Calendar size={30}/><strong>Nenhum compromisso nesta data</strong>
          <Link href={agenda+'&new=1'} className="ed-link"><Plus size={18}/>Agendar atendimento</Link>
        </div>}</div>
        {!today && <button className="ed-link" onClick={()=>setDate(localDate())}>Voltar para hoje</button>}
      </section>
      <section className="ed-numbers">
        <h2>Seu mês em números</h2>
        <div className="ed-stats">
          <Link className="card" href="/patients"><Users/><b>{data.patients}</b><span>Pacientes</span></Link>
          <Link className="card" href="/patients"><Tooth/><b>{data.teeth}</b><span>Dentes tratados</span></Link>
          <button className="card" onClick={()=>setDialog('clinics')}><Building2/><b>{clinics.length}</b><span>Clínicas</span></button>
        </div>
        <div className="card ed-counts">
          <button onClick={()=>setDialog('active')}><ClipboardList/>Em atendimento<b>{active.length}</b><ChevronRight/></button>
          <button onClick={()=>setDialog('completed')}><CircleCheck/>Atendimentos concluídos<b>{completed.length}</b><ChevronRight/></button>
        </div>
      </section>
    </div>
    {dialog && <Modal title={dialog==='new'?'Novo caso':dialog==='clinics'?'Clínicas do mês':dialog==='completed'?'Atendimentos concluídos':dialog==='active'?'Em atendimento':'Detalhes do atendimento'} onClose={()=>setDialog(null)}>
      {dialog==='new'?<NewCase date={date}/>:dialog==='clinics'?
        (clinics.length?clinics.map(name=><div key={name} className="ed-row"><Building2/><span><strong>{name}</strong><small>Compromissos no mês · {data.appointments.filter(a=>a.clinic===name).length}</small></span></div>):<p>As clínicas da agenda e dos lançamentos aparecerão aqui.</p>):
        typeof dialog==='string'?((dialog==='active'?active:completed).length?(dialog==='active'?active:completed).map(row):<p>Sem atendimentos nesta situação no mês.</p>):
        <div className="stack ed-detail">
          <h3>{dialog.patient_name || 'Sem paciente vinculado'}</h3><p>{dialog.procedure}</p>
          <p>{dialog.clinic} · {asDate(dialog.date).toLocaleDateString('pt-BR')} às {dialog.time}</p>
          <p>{labels[dialog.status]}</p>
          {dialog.patient_id && <Link className="ed-link" href={'/patients/'+dialog.patient_id}>Abrir ficha do paciente</Link>}
          <Link className="button button-primary" href={'/agenda?date='+dialog.date}>Abrir agenda do dia</Link>
        </div>}
    </Modal>}
  </div>;
}
