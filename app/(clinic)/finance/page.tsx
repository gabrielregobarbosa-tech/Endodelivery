'use client';
import { useSearchParams } from 'next/navigation';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Wallet } from 'lucide-react';
import { localDate, formatDate } from '@/components/date';
import { api } from '@/components/api';
import { ChargeEditor, money, Revenue, usePrivacy } from '@/components/finance';
import { Button, EmptyState, Notice, Spinner } from '@/components/ui';
import { shiftMonth, type Charge } from '@/lib/finance';

export default function Finance() {
  const searchParams = useSearchParams();
  const [month, setMonth] = useState(() => {
    const value = searchParams.get('month') || '';
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : localDate().slice(0,7);
  });
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState<Charge | 'new' | null>(null);
  const [filter, setFilter] = useState('Todos');
  const [search, setSearch] = useState('');
  const privacy = usePrivacy();
  const [data, setData] = useState<{ key:string; entries:Charge[]; error?: string }>();
  const key = month + ':' + refresh;
  useEffect(() => {
    const controller = new AbortController();
    api<{entries:Charge[]}>('/api/finance?month=' + month, {signal:controller.signal})
      .then(result => setData({ key, entries:result.entries }))
      .catch(e => { if (!controller.signal.aborted) setData({ key, entries:[], error:e.message }); });
    return () => controller.abort();
  }, [key,month]);
  const items = (data?.entries || []).filter(item => {
    const due = item.amount_cents > item.paid_cents;
    return (filter === 'Todos' || (filter === 'A receber' ? due : !due)) &&
      [item.patient_name, item.clinic, item.description].join(' ').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'));
  });
  function step(n: number) {
    setNotice('');
    setMonth(shiftMonth(month,n));
  }
  return <div className="page">
    <div className="ed-line">
      <h1>Finanças</h1>
      <Button onClick={() => setEditor('new')}><Plus size={18} />Novo lançamento</Button>
    </div>
    <div className="ed-columns">
      <div>
        <div className="ed-month">
          <button aria-label="Mês anterior" onClick={() => step(-1)}><ChevronLeft /></button>
          <strong>{new Date(month + '-01T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong>
          <button aria-label="Próximo mês" onClick={() => step(1)}><ChevronRight /></button>
        </div>
        {data?.key === key && !data.error && <Revenue entries={data.entries} month={month} {...privacy} />}
        <p className="muted ed-note">Valores agrupados pela data do atendimento. O recebido inclui pagamentos parciais.</p>
      </div>
      <section className="ed-ledger">
        <h2>Lançamentos</h2>
        <input type="search" className="input" aria-label="Buscar lançamentos" placeholder="Paciente, clínica ou procedimento" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="ed-chips">{['Todos','A receber','Quitados'].map(f => <button key={f} aria-pressed={filter===f} onClick={() => setFilter(f)}>{f}</button>)}</div>
        {notice && <Notice kind="success">{notice}</Notice>}
        {data?.key !== key ? <Spinner /> : data.error ? <Notice>{data.error} <button className="ed-link" onClick={()=>setRefresh(v=>v+1)}>Tentar novamente</button></Notice> :
        !items.length ? <EmptyState title="Nenhum lançamento" description="Confira o mês e os filtros ou registre um valor." icon={<Wallet />} /> :
        <div className="card">{items.map(item => {
          const due = item.amount_cents - item.paid_cents;
          return <button key={item.id} className="ed-row" onClick={() => setEditor(item)}>
            <span><strong>{item.patient_name || item.description}</strong>
              {item.patient_name && <span>{item.description}</span>}
              <small>{formatDate(item.service_date)}{item.clinic && ' · ' + item.clinic}</small>
            </span>
            <span className="ed-sum"><strong>{money(item.amount_cents,privacy.hidden)}</strong>
              <small>{due ? 'A receber ' + money(due,privacy.hidden) : 'Quitado'}</small>
            </span><ChevronRight size={16} />
          </button>;
        })}</div>}
      </section>
    </div>
    {editor && <ChargeEditor date={month === localDate().slice(0,7) ? localDate() : month+'-01'} entry={editor==='new' ? undefined : editor}
      onClose={() => setEditor(null)} onSaved={(date,message) => {
        setEditor(null); setNotice(message); setMonth(date.slice(0,7)); setSearch(''); setFilter('Todos'); setRefresh(v => v+1);
      }} />}
  </div>;
}
