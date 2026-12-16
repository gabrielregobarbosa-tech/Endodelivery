'use client';

import { useState, type FormEvent } from 'react';
import { CopyPlus, Plus, Trash2 } from 'lucide-react';
import { api, type Patient } from './api';
import { Button, Field, Notice } from './ui';
import { localDate } from './date';
import { money } from './finance';
import { cents } from '@/lib/finance';
import { arches, toothPath, type Quote } from '@/lib/quotes';

export function Odontogram({teeth,add}:{teeth:string[];add?:(tooth:string)=>void}) {
  return <div className="odonto">
    <div className="odonto-sides"><span>Direita</span><span>Esquerda</span></div>
    {arches.map((arch,row)=><div className={'odonto-arch arch-'+row} key={row}>
      {arch.map(tooth=>{
        const selected = teeth.includes(tooth);
        const content = <>
          <svg viewBox="0 0 24 36" width="24" height="36" aria-hidden="true">
            <path d={toothPath(tooth)} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
          </svg>
          <span>{tooth}</span>
        </>;
        return add ? <button type="button" data-included={selected} key={tooth}
          aria-label={'Adicionar dente '+tooth} onClick={()=>add(tooth)}>{content}</button>
          : <span key={tooth} data-included={selected}>{content}</span>;
      })}
    </div>)}
    <p><i/> Dentes incluídos no orçamento</p>
  </div>;
}

type Line = {key:string; tooth:string; description:string; price:string};
type Props = {
  quote?:Quote; patients:Pick<Patient,'id'|'name'>[]; patientId:string;
  cancel:()=>void; saved:(id:string)=>void;
};
export function QuoteEditor({quote,patients,patientId,cancel,saved}:Props) {
  const [lines,setLines] = useState<Line[]>(()=>quote?.items.map(item=>({
    tooth:item.tooth,description:item.description,key:item.id,price:(item.amount_cents/100).toFixed(2).replace('.',','),
  })) || []);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  function add(tooth:string,copy?:Line) {
    if(lines.length>=64) {setError('Limite de 64 procedimentos por orçamento.');return;}
    setLines([...lines,{key:crypto.randomUUID(),tooth,description:copy?.description || '',price:copy?.price || ''}]);
    setError('');
  }
  function update(key:string,change:Partial<Line>) {
    setLines(lines.map(line=>line.key===key ? {...line,...change}:line));
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const items = lines.map(line=>({tooth:line.tooth,description:line.description.trim(),amount_cents:cents(line.price)}));
    if (!items.length) return setError('Selecione pelo menos um dente no odontograma.');
    if (items.some(i=>!i.amount_cents || !i.description)) return setError('Preencha cada procedimento com um valor positivo, por exemplo 450,00.');
    setBusy(true);
    try {
      const data = {id:quote?.id,revision:quote?.revision,patient_id:quote?.patient_id || patientId || form.get('patient'),
        issued_on:form.get('issued_on'),valid_until:form.get('valid_until'),terms:form.get('terms'),items};
      const response = await api<{id:string}>('/api/quotes',{method:quote?'PUT':'POST',body:JSON.stringify(data)});
      saved(response.id);
    } catch(e) { setError((e as Error).message); setBusy(false); }
  }

  return <form className="page quote-editor" onSubmit={submit}>
    <div className="ed-line"><h1>{quote?'Editar orçamento':'Novo orçamento'}</h1>
      <Button type="button" disabled={busy} variant="ghost" onClick={cancel}>Cancelar</Button>
    </div>
    <section className="card q-panel">
      <div className="q-dates">
        <Field label="Paciente"><select className="select" name="patient" required disabled={!!(patientId || quote)}
          defaultValue={quote?.patient_id || patientId}>
          <option value="">Selecione o paciente</option>
          {patients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></Field>
        <Field label="Emissão"><input className="input" name="issued_on" type="date" required defaultValue={quote?.issued_on || localDate()}/></Field>
        <Field label="Válido até"><input className="input" name="valid_until" type="date" defaultValue={quote?.valid_until}/></Field>
      </div>
    </section>
    <section className="card q-panel">
      <div><h2>Odontograma</h2><p className="muted">Toque em um dente para incluir um procedimento. Toque novamente para incluir outro no mesmo dente.</p></div>
      <Odontogram teeth={lines.map(l=>l.tooth)} add={t=>add(t)}/>
      <datalist id="procedures">{['Tratamento endodôntico','Retratamento endodôntico','Remoção de pino','Desobturação para pino','Selamento de perfuração','Avaliação endodôntica'].map(v=><option key={v} value={v}/>)}</datalist>
      <div className="q-lines">{lines.map((line,index)=><div key={line.key} className="q-edit-line">
        <b>{line.tooth}</b>
        <Field label="Procedimento"><input className="input" list="procedures" required maxLength={160} placeholder="Escolha ou digite" value={line.description} onChange={e=>update(line.key,{description:e.target.value})}/></Field>
        <Field label="Valor (R$)"><input className="input" required inputMode="decimal" placeholder="0,00" maxLength={14} value={line.price} onChange={e=>update(line.key,{price:e.target.value})}/></Field>
        <button type="button" className="icon-button" title="Duplicar procedimento" aria-label={'Duplicar item '+(index+1)} onClick={()=>add(line.tooth,line)}><CopyPlus size={18}/></button>
        <button type="button" className="icon-button danger-text" aria-label={'Remover item '+(index+1)} onClick={()=>setLines(lines.filter(l=>l.key!==line.key))}><Trash2 size={17}/></button>
      </div>)}</div>
      <div className="q-total"><span aria-live="polite">{lines.length} {lines.length===1?'procedimento':'procedimentos'}</span>
        <strong>{money(lines.reduce((sum,l)=>sum+(cents(l.price) || 0),0))}</strong></div>
    </section>
    <Field label="Condições de pagamento e observações"><textarea className="textarea" name="terms" rows={3} maxLength={2000} defaultValue={quote?.terms}/></Field>
    {error && <Notice>{error}</Notice>}
    <Button type="submit" disabled={busy}><Plus size={17}/>{busy?'Salvando…':'Salvar orçamento'}</Button>
  </form>;
}
