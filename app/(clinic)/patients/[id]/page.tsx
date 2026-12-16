'use client';
import { useSearchParams } from 'next/navigation';
import { SessionEditor } from '@/components/session-editor';
import { ChargeButton } from '@/components/finance';
import Link from '@/components/nav-link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, FileText, ImagePlus, Images, Pencil, Plus, Share2, Stethoscope, Trash2 } from 'lucide-react';
import { api, sharePdf, type Patient, type Visit, type Radiograph } from '@/components/api';
import { formatDate, selectedDate } from '@/components/date';
import { Button, EmptyState, Field, Modal, Notice, PageHeader, Spinner } from '@/components/ui';

type Detail = { patient: Patient; visits: Visit[]; radiographs: Radiograph[] };
export default function PatientPage() {
  const searchParams = useSearchParams();
  const [imageState, setImageState] = useState<'pending'|'ready'|'error'>('pending');
  const params = useParams<{ id: string }>(), router = useRouter(), id = params.id;
  const [detail, setDetail] = useState<Detail | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const [maxUploadBytes, setMaxUploadBytes] = useState(4 * 1024 * 1024);
  useEffect(() => { let active = true; api<{ max_upload_bytes?: number }>('/api/health').then(result => { if (active && result.max_upload_bytes && result.max_upload_bytes > 0) setMaxUploadBytes(result.max_upload_bytes); }).catch(() => {}); return () => { active = false; }; }, []);
  const newCase = selectedDate(searchParams.get('novo'));
  const [modal, setModal] = useState<'visit' | 'image' | 'patient' | null>(null), [editVisit, setEditVisit] = useState<Visit | null>(null), [previous, setPrevious] = useState<Visit | null>(null), [imageView, setImageView] = useState<Radiograph | null>(null);
  function closeVisit() {
    setModal(null); setPrevious(null); setEditVisit(null);
    if (newCase) window.history.replaceState(null, '', '/patients/'+id);
  }
  async function load() { try { setDetail(await api<Detail>(`/api/patients/${id}`)); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }
  useEffect(() => {
    let active = true;
    api<Detail>(`/api/patients/${id}`).then(result => { if (active) setDetail(result); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  function startVisit(visit: Visit | null = null, prior: Visit | null = null) {
    setEditVisit(visit);
    setPrevious(prior);
    setError('');
    setNotice('');
    setModal('visit');
  }
  function savedVisit(value: Visit, add: boolean) {
    setDetail(current => {
      if (!current) return current;
      const visits = [value, ...current.visits.filter(v => v.id !== value.id)].sort((a,b) =>
        b.attended_at.localeCompare(a.attended_at) || b.created_at.localeCompare(a.created_at) || b.session_number-a.session_number);
      return { ...current, visits };
    });
    if (add) startVisit(null, value);
    else { closeVisit(); setNotice('Atendimento salvo com sucesso.'); }
  }
  async function savePatient(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setError(''); try { await api(`/api/patients/${id}`, { method: 'PATCH', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); await load(); setModal(null); setNotice('Cadastro atualizado.'); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function uploadImage(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); const file = data.get('file') as File; if (!file?.size) { setError('Selecione uma radiografia.'); return; } if (file.size > maxUploadBytes) { setError(`A imagem deve ter no máximo ${maxUploadBytes / 1024 / 1024} MB.`); return; } setBusy(true); setError(''); try { await api(`/api/patients/${id}/radiographs`, { method: 'POST', body: data }); await load(); setModal(null); setNotice('Radiografia adicionada.'); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function remove(url: string, text: string) { if (!confirm(text)) return; setBusy(true); setError(''); try { await api(url, { method: 'DELETE' }); await load(); setImageView(null); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function report() { setBusy(true); setError(''); try { await sharePdf(`/api/patients/${id}/report`, `relatorio-endodontico-${detail?.patient.name.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.pdf`); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  if (loading) return <Spinner />;
  if (!detail) return <div className="page"><Link href="/patients" className="back-link"><ArrowLeft size={17} />Voltar para pacientes</Link><Notice>{error || 'Paciente não encontrado.'}</Notice></div>;
  const { patient, visits, radiographs } = detail;
  const continuations = new Map(visits.filter(v=>v.previous_visit_id).map(v=>[v.previous_visit_id,v]));
  const prior = editVisit ? visits.find(v=>v.id===editVisit.previous_visit_id) : previous;
  return <div className="page"><Link href="/patients" className="back-link"><ArrowLeft size={17} />Todos os pacientes</Link><PageHeader eyebrow="PRONTUÁRIO DO PACIENTE" title={patient.name} description={patient.referring_professional ? `Indicação de ${patient.referring_professional}` : 'Acompanhe o cuidado em cada atendimento.'} action={<div className="actions"><Button variant="secondary" onClick={() => { setError(''); setModal('patient'); }}><Pencil size={17} />Editar cadastro</Button><Button onClick={report} disabled={busy}><Share2 size={17} />Relatório PDF</Button></div>} />{error && !modal && <Notice>{error}</Notice>}{notice && <Notice kind="success">{notice}</Notice>}<div className="patient-overview card"><div className="patient-overview-item"><span>Nascimento</span><strong>{patient.birth_date ? formatDate(patient.birth_date) : 'Não informado'}</strong></div><div className="patient-overview-item"><span>Contato</span><strong>{patient.phone || 'Não informado'}</strong></div><div className="patient-overview-item"><span>Atendimentos</span><strong>{visits.length} {visits.length === 1 ? 'registro' : 'registros'}</strong></div><div className="patient-overview-item"><span>Radiografias</span><strong>{radiographs.length} {radiographs.length === 1 ? 'imagem' : 'imagens'}</strong></div>{patient.notes && <div className="patient-note"><span>Observações do cadastro</span><p>{patient.notes}</p></div>}</div><Link className="card ed-quote-link" href={'/orcamentos?patient_id='+id}>
      <FileText size={20}/><span>Orçamentos e tratamentos a fazer</span><Plus size={18}/>
    </Link><div className="detail-columns"><section className="stack"><div className="section-heading"><div className="row"><Stethoscope size={20} /><h2>Histórico clínico</h2></div><Button size="sm" variant="secondary" onClick={() => startVisit()}><Plus size={16} />Novo atendimento</Button></div>{visits.length === 0 ? <div className="card"><EmptyState icon={<Stethoscope size={27} />} title="Vamos registrar o primeiro cuidado?" description="Adicione o tratamento, a odontometria e as informações clínicas do atendimento." action={<Button onClick={() => startVisit()}><Plus size={17} />Novo atendimento</Button>} /></div> : visits.map(visit => <article key={visit.id} className="card visit-card"><header className="visit-header"><div><span className="visit-date"><CalendarDays size={15} />{formatDate(visit.attended_at)}</span><h3>{visit.treatment || 'Atendimento endodôntico'}</h3></div><span className="tooth-badge">Elemento <strong>{visit.tooth || '—'}</strong></span></header><div className="visit-content">
    <div className="session-strip"><b>{visit.session_number}ª sessão</b>
      <span>{visit.completion === 'completed' ? 'Tratamento concluído' : visit.completion === 'ongoing' ?
        (continuations.has(visit.id) ? 'Sessão intermediária' : 'Tratamento em andamento') : 'Conclusão não informada'}</span>
    </div>
    {visit.medication && <p className="session-mic"><strong>Medicação intracanal</strong> {visit.medication}</p>}
    {visit.canals.length > 0 && <div className="table-scroll"><table className="clinical-table"><thead><tr><th>Canal</th><th>Odontometria</th><th>LAF</th></tr></thead><tbody>{visit.canals.map((canal, index) => <tr key={index}><td>{canal.name || '—'}</td><td>{canal.odontometry || '—'}</td><td>{canal.laf || '—'}</td></tr>)}</tbody></table></div>}{(visit.completion !== 'ongoing' || visit.cement || visit.irrigant) && <dl className="clinical-details"><div><dt>Cimento utilizado</dt><dd>{visit.cement || 'Não informado'}</dd></div><div><dt>Irrigante</dt><dd>{visit.irrigant || 'Não informado'}</dd></div></dl>}{visit.notes && <div className="clinical-notes"><span>Observações clínicas</span><p>{visit.notes}</p></div>}
    {visit.completion === 'ongoing' && !continuations.has(visit.id) &&
      <Button className="session-add" variant="secondary" onClick={()=>startVisit(null,visit)}><Plus size={16}/>Adicionar nova sessão</Button>}
    </div><footer className="visit-footer"><ChargeButton patient={patient} date={visit.attended_at} description={visit.treatment.slice(0,200)} /><Button size="sm" variant="ghost" onClick={() => startVisit(visit)}><Pencil size={14} />Editar</Button>{!continuations.has(visit.id) && <button className="icon-button danger-text" aria-label="Excluir atendimento" onClick={() => remove(`/api/visits/${visit.id}`, 'Excluir este atendimento? Esta ação não pode ser desfeita.')} disabled={busy}><Trash2 size={16} /></button>}</footer></article>)}</section><aside className="stack"><div className="section-heading"><div className="row"><Images size={20} /><h2>Radiografias</h2></div><Button size="sm" variant="ghost" onClick={() => { setError(''); setModal('image'); }}><Plus size={17} />Adicionar</Button></div><div className="card">{radiographs.length === 0 ? <EmptyState icon={<ImagePlus size={26} />} title="Imagens que contam a história" description="Adicione radiografias com legendas. Elas também aparecerão no relatório." action={<Button variant="secondary" size="sm" onClick={() => setModal('image')}>Adicionar radiografia</Button>} /> : <div className="radiograph-grid">{radiographs.map(image => <button key={image.id} className="radiograph-item" onClick={() => { setImageState("pending"); setImageView(image); }}><Image unoptimized width={400} height={300} src={`/api/radiographs/${image.id}`} alt={image.caption || 'Radiografia do paciente'} loading="lazy" /><span>{image.caption || 'Sem legenda'}</span><small>{formatDate(image.created_at)}</small></button>)}</div>}</div><div className="pdf-tip"><FileText size={22} /><h3>Pronto para compartilhar.</h3><p>Gere o relatório com os dados clínicos e radiografias. No iPhone, escolha o WhatsApp no menu de compartilhamento.</p><Button variant="secondary" size="sm" onClick={report} disabled={busy}><Share2 size={16} />Gerar relatório</Button></div></aside></div>{(modal === 'visit' || !!newCase) && <SessionEditor
    key={editVisit ? 'edit-'+editVisit.id : previous ? 'after-'+previous.id : 'new'} patientId={id} date={newCase}
    previous={prior} edit={editVisit} next={editVisit ? continuations.get(editVisit.id) : undefined}
    close={closeVisit} saved={savedVisit}
  />}{modal === 'image' && <Modal title="Adicionar radiografia" onClose={() => !busy && setModal(null)}><form className="stack" onSubmit={uploadImage}>{error && <Notice>{error}</Notice>}<Field label="Imagem da radiografia" hint={`JPEG, PNG ou WebP. Até ${maxUploadBytes / 1024 / 1024} MB.`}><input className="input file-input" type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></Field><Field label="Legenda"><input className="input" name="caption" maxLength={500} placeholder="Ex.: Radiografia inicial — elemento 36" /></Field><Field label="Vincular ao atendimento"><select className="select" name="visit_id" defaultValue=""><option value="">Sem vínculo específico</option>{visits.map(visit => <option key={visit.id} value={visit.id}>{formatDate(visit.attended_at)} — elemento {visit.tooth} · {visit.session_number}ª sessão</option>)}</select></Field><div className="modal-actions"><Button type="button" variant="secondary" onClick={() => setModal(null)} disabled={busy}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Adicionar radiografia'}</Button></div></form></Modal>}{modal === 'patient' && <Modal title="Editar cadastro" onClose={() => !busy && setModal(null)}><form className="stack" onSubmit={savePatient}>{error && <Notice>{error}</Notice>}<Field label="Nome completo"><input className="input" name="name" required minLength={2} maxLength={160} defaultValue={patient.name} /></Field><Field label="Profissional indicador"><input className="input" name="referring_professional" maxLength={160} defaultValue={patient.referring_professional} /></Field><div className="form-grid"><Field label="Data de nascimento"><input className="input" name="birth_date" type="date" defaultValue={patient.birth_date} /></Field><Field label="Telefone"><input className="input" name="phone" type="tel" maxLength={40} defaultValue={patient.phone} /></Field></div><Field label="Observações"><textarea className="textarea" name="notes" rows={3} maxLength={10000} defaultValue={patient.notes} /></Field><div className="modal-actions"><Button type="button" variant="danger" disabled={busy} onClick={async () => { if (!confirm('Excluir o paciente e o histórico clínico? Os lançamentos financeiros serão mantidos sem o vínculo com o paciente. Esta ação não pode ser desfeita.')) return; setBusy(true); try { await api(`/api/patients/${id}`, { method: 'DELETE' }); router.push('/patients'); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Excluir paciente</Button><Button type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar alterações'}</Button></div></form></Modal>}{imageView && <Modal title={imageView.caption || 'Radiografia'} onClose={() => setImageView(null)}>{imageState === 'pending' && <Spinner />}{imageState === 'error' && <Notice>Não foi possível carregar a imagem.</Notice>}<Image unoptimized loading="eager" onLoad={() => setImageState('ready')} onError={() => setImageState('error')} style={{ display: imageState === 'ready' ? 'block' : 'none' }} width={1200} height={900} className="radiograph-full" src={`/api/radiographs/${imageView.id}`} alt={imageView.caption || 'Radiografia do paciente'} /><p className="muted">Adicionada em {formatDate(imageView.created_at)}</p><div className="modal-actions"><Button variant="danger" onClick={() => remove(`/api/radiographs/${imageView.id}`, 'Excluir esta radiografia permanentemente?')} disabled={busy}><Trash2 size={16} />Excluir imagem</Button></div></Modal>}</div>;
}
