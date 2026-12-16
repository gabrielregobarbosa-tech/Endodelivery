'use client';
import { useSearchParams } from 'next/navigation';
import Link from '@/components/nav-link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronRight, Plus, Search, UsersRound, UserRoundPlus } from 'lucide-react';
import { api, type Patient } from '@/components/api';
import { useRouter } from 'next/navigation';
import { formatDate, selectedDate } from '@/components/date';
import { Button, EmptyState, Field, Modal, Notice, PageHeader, Spinner } from '@/components/ui';

export default function PatientsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const newCase = selectedDate(searchParams.get('novo'));
  const [patients, setPatients] = useState<Patient[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [query, setQuery] = useState(''), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  function closePatient() {
    setOpen(false);
    if (newCase) window.history.replaceState(null, '', '/patients');
  }
  async function load() { try { const result = await api<{ patients: Patient[] }>('/api/patients'); setPatients(result.patients); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  useEffect(() => {
    let active = true;
    api<{ patients: Patient[] }>('/api/patients').then(result => { if (active) setPatients(result.patients); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); setBusy(true); setError('');
    try { const { patient } = await api<{ patient: Patient }>('/api/patients', { method: 'POST', body: JSON.stringify(data) });
      if (newCase) { router.replace('/patients/'+patient.id+'?novo='+newCase); return; }
      await load(); setOpen(false); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const shown = patients.filter(p => `${p.name} ${p.referring_professional}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
  return <div className="page"><PageHeader eyebrow="CUIDADO QUE CONTINUA" title="Pacientes" description="Cada história, um cuidado único." action={<Button onClick={() => { setError(''); setOpen(true); }}><Plus size={18} />Novo paciente</Button>} /><section className="welcome-banner"><div><span className="eyebrow">MAIS PRESENÇA. MENOS PAPEL.</span><h2>Tudo sobre seus pacientes,<br />sempre à mão.</h2><p>Da ficha clínica ao relatório final,<br className="mobile-only" /> acompanhe cada detalhe.</p></div><div className="banner-art" aria-hidden="true"><span className="art-ring" /><span className="art-ring art-ring-two" /><div className="art-file"><span className="art-file-icon"><UsersRound size={28} /></span><i /><i /><span className="art-file-check">✓</span></div></div></section><div className="section-heading"><div className="row"><h2>Seus pacientes</h2><span className="count">{patients.length}</span></div><span className="muted section-caption">Organizados com cuidado</span></div>{error && !open && <Notice>{error}</Notice>}<div className="card patient-list-card"><div className="list-toolbar"><label className="search-input"><Search size={18} /><input aria-label="Buscar pacientes" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nome ou indicador…" /></label><span className="result-count">{shown.length} {shown.length === 1 ? 'paciente' : 'pacientes'}</span></div>{loading ? <Spinner /> : patients.length === 0 ? <EmptyState icon={<UserRoundPlus size={28} />} title="Seu primeiro paciente começa aqui" description="Cadastre um paciente para organizar seu histórico, ficha clínica e radiografias." action={<Button onClick={() => setOpen(true)} variant="secondary"><Plus size={17} />Cadastrar paciente</Button>} /> : shown.length === 0 ? <EmptyState icon={<Search size={26} />} title="Nenhum paciente encontrado" description="Tente buscar por outro nome ou profissional indicador." /> : <div className="patient-list">{shown.map(patient => <Link href={`/patients/${patient.id}`} className="patient-row" key={patient.id}><span className="avatar patient-avatar">{patient.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}</span><div className="patient-info"><strong>{patient.name}</strong><span>{patient.referring_professional ? `Indicação: ${patient.referring_professional}` : 'Sem profissional indicador'}</span></div><span className="patient-added">Cadastro em {formatDate(patient.created_at)}</span><span className="patient-open">Abrir ficha <ArrowUpRight size={16} /></span><ChevronRight className="mobile-only" size={18} /></Link>)}</div>}</div>{(open || !!newCase) && <Modal title="Novo paciente" onClose={() => !busy && closePatient()}><form className="stack" onSubmit={save}>{error && <Notice>{error}</Notice>}<Field label="Nome completo"><input className="input" name="name" required minLength={2} maxLength={160} placeholder="Nome do paciente" autoComplete="off" /></Field><Field label="Profissional indicador"><input className="input" name="referring_professional" maxLength={160} placeholder="Dentista que encaminhou o paciente" /></Field><div className="form-grid"><Field label="Data de nascimento"><input className="input" name="birth_date" type="date" /></Field><Field label="Telefone"><input className="input" name="phone" type="tel" maxLength={40} placeholder="(00) 00000-0000" /></Field></div><Field label="Observações"><textarea className="textarea" name="notes" rows={3} maxLength={10000} placeholder="Informações importantes para o atendimento" /></Field><p className="field-hint">Após cadastrar, abra a ficha para registrar a data do atendimento, elemento dentário e tratamento.</p><div className="modal-actions"><Button type="button" variant="secondary" onClick={closePatient} disabled={busy}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Cadastrar paciente'}</Button></div></form></Modal>}</div>;
}
