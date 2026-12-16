'use client';

import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Plus, Trash2, Wallet } from 'lucide-react';
import Link from './nav-link';
import { api, type Patient } from './api';
import { Button, Field, Modal, Notice } from './ui';
import { balance, cents, type Charge } from '@/lib/finance';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (value: number, hidden = false) => hidden ? 'R$ •••••' : brl.format(value / 100);
const decimal = (value: number) => (value / 100).toFixed(2).replace('.', ',');

export function usePrivacy() {
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('ed-mask') === '1'; } catch { return false; }
  });
  function toggle() {
    try { localStorage.setItem('ed-mask', hidden ? '0' : '1'); } catch { /* Session only. */ }
    setHidden(!hidden);
  }
  return { hidden, toggle };
}

export function Revenue({ month, entries, hidden, toggle, href }: {
  href?: string;
  month: string; entries: Charge[]; hidden: boolean; toggle: () => void;
}) {
  const { total, paid, due } = balance(entries);
  const label = new Date(month + '-01T12:00:00').toLocaleDateString('pt-BR', { month:'long' });
  return <section className="ed-revenue" aria-label="Faturamento">
    <Tooth />
    <div>Faturamento de {label}
      <button type="button" onClick={toggle} aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}>
        {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
    <strong>{href ? <Link href={href} aria-label={'Abrir finanças de '+label+', '+money(total, hidden)}>{money(total, hidden)}</Link> : money(total, hidden)}</strong>
    <footer>
      <div>Recebido<strong>{money(paid, hidden)}</strong></div>
      <div>A receber<strong>{money(due, hidden)}</strong></div>
    </footer>
  </section>;
}

export function Tooth() {
  return <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M12 4C9.5 4 8.7 2.4 6 2.6 2.6 2.9 1.3 6.7 3.2 10.7c.9 2 1.5 2.8 1.9 5.3.6 3.8 1.4 5.5 3 5.5 2.7 0 1.1-8.5 3.9-8.5s1.2 8.5 3.9 8.5c1.6 0 2.4-1.7 3-5.5.4-2.5 1-3.3 1.9-5.3C22.7 6.7 21.4 2.9 18 2.6 15.3 2.4 14.5 4 12 4Z" />
  </svg>;
}

type Seed = { date: string; patient?: Pick<Patient, 'name'|'id'>; description?: string; clinic?: string };
type Editor = Seed & { entry?: Charge; onClose: () => void; onSaved: (date: string, message: string) => void };

export function ChargeButton(props: Seed) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return <>
    <Button variant="ghost" type="button" size="sm" onClick={() => setOpen(true)}>
      {saved ? <Check size={15} /> : <Wallet size={15} />}{saved ? 'Salvo' : 'Lançar valor'}
    </Button>
    {open && <ChargeEditor {...props} onClose={() => setOpen(false)} onSaved={() => { setSaved(true); setOpen(false); }} />}
  </>;
}

export function ChargeEditor({ date, patient, description, clinic, entry, onSaved, onClose }: Editor) {
  const [options, setOptions] = useState<Pick<Patient, 'id'|'name'>[] | null>(patient ? [patient] : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [price, setPrice] = useState(entry ? decimal(entry.amount_cents) : '');
  const [paid, setPaid] = useState(entry ? decimal(entry.paid_cents) : '');
  useEffect(() => {
    if (patient) return;
    const controller = new AbortController();
    api<{ patients: Patient[] }>('/api/patients', { signal:controller.signal })
      .then(data => setOptions(data.patients))
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [patient]);

  async function submit(form: FormData) {
    const total = cents(price), received = cents(paid || '0');
    if (!total) return setError('Informe um valor positivo de até R$ 999.999,99.');
    if (received === null || received > total) return setError('O valor recebido deve estar entre zero e o valor total.');
    const service_date = String(form.get('date'));
    const body = {
      id:entry?.id, revision:entry?.revision, patient_id:patient?.id || form.get('patient') || null,
      service_date, description:form.get('description'), clinic:form.get('clinic'),
      amount_cents:total, paid_cents:received,
    };
    setBusy(true);
    try {
      await api('/api/finance', { method:entry ? 'PATCH' : 'POST', body:JSON.stringify(body) });
      onSaved(service_date, 'Lançamento salvo.');
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  async function remove() {
    if (!entry || !confirm('Excluir este lançamento financeiro? A ficha clínica será preservada.')) return;
    setBusy(true);
    try {
      await api('/api/finance', { method:'DELETE', body:JSON.stringify({ id:entry.id, revision:entry.revision }) });
      onSaved(entry.service_date, 'Lançamento excluído.');
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  return <Modal title={entry ? 'Editar lançamento' : 'Novo lançamento'} onClose={() => !busy && onClose()}>
    <form className="stack ed-form" onSubmit={e => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
      <Field label="Paciente">
        {options ? <select className="select" name="patient" disabled={!!patient} defaultValue={patient?.id || entry?.patient_id || ''}>
          <option value="">Sem vínculo</option>
          {options.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select> : <span>{error ? 'Lista indisponível' : 'Carregando pacientes…'}</span>}
      </Field>
      <Field label="Procedimento"><input name="description" className="input" required maxLength={200} defaultValue={entry?.description ?? description} /></Field>
      <div className="form-grid">
        <Field label="Data do atendimento"><input type="date" name="date" required className="input" defaultValue={entry?.service_date || date} min="1900-01-01" max="2100-12-31" /></Field>
        <Field label="Clínica"><input className="input" name="clinic" maxLength={200} defaultValue={entry?.clinic ?? clinic} /></Field>
      </div>
      <div className="form-grid">
        <Field label="Valor total (R$)"><input className="input" inputMode="decimal" placeholder="0,00" required value={price} onChange={e => setPrice(e.target.value)} /></Field>
        <Field label="Já recebido (R$)"><input className="input" inputMode="decimal" placeholder="0,00" value={paid} onChange={e => setPaid(e.target.value)} /></Field>
      </div>
      <div className="ed-line">
        <span>Saldo <b>{money(Math.max(0,(cents(price) || 0) - (cents(paid) || 0)))}</b></span>
        <button type="button" className="ed-link" onClick={() => setPaid(price)}>Marcar como recebido</button>
      </div>
      {error && <Notice>{error}</Notice>}
      <div className="modal-actions">
        {entry ? <Button type="button" variant="danger" disabled={busy} onClick={remove}><Trash2 size={16} />Excluir</Button>
          : <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button>}
        <Button type="submit" disabled={busy || !options}>{busy ? 'Salvando…' : <><Plus size={17} />Salvar lançamento</>}</Button>
      </div>
    </form>
  </Modal>;
}
