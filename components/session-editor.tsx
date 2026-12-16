'use client';

import { useState, type FormEvent } from 'react';
import { CalendarDays, Check, Plus, X } from 'lucide-react';
import { api, type Visit, type Canal } from './api';
import { localDate, formatDate } from './date';
import { Button, Field, Modal, Notice } from './ui';

const newCanal = (): Canal => ({ name:'', odontometry:'', laf:'' });
const choices = ['Hidróxido de cálcio', 'Clorexidina', 'Pasta antibiótica', 'Sem medicação', 'Não informada'];

type Props = {
  plan?: { id:string; tooth:string; description:string };
  patientId:string;
  edit?:Visit | null;
  previous?:Visit | null;
  next?:Visit;
  date:string;
  close:()=>void;
  saved:(value:Visit, add:boolean)=>void;
};

export function SessionEditor({ plan, patientId, edit, previous, next, date, close, saved }:Props) {
  const [outcome, setOutcome] = useState<Visit['completion']>(edit?.completion || 'unspecified');
  const [canals, setCanals] = useState<Canal[]>(edit?.canals.length ? edit.canals : [newCanal()]);
  const [medicine, setMedicine] = useState(edit?.medication && !choices.includes(edit.medication) ? 'Outra' : edit?.medication || '');
  const [other, setOther] = useState(edit?.medication && !choices.includes(edit.medication) ? edit.medication : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const continuing = !!previous && !edit;
  const number = edit?.session_number ?? (previous?.session_number ?? 0)+1;
  const suggestedDate = continuing && previous.attended_at > localDate() ? previous.attended_at : localDate();
  const title = edit ? 'Editar atendimento' : continuing ? 'Nova sessão' : 'Novo atendimento';
  const finished = outcome === 'completed';
  const ongoing = outcome === 'ongoing';

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const add = ongoing && !next && (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'continue';
    const list = canals.filter(c => c.name.trim() || c.odontometry.trim() || c.laf.trim());
    if (finished && list.some(c=>!c.name.trim())) return setError('Informe o nome de cada canal preenchido.');
    const medication = medicine === 'Outra' ? String(form.get('other') || '').trim() : medicine;
    if (ongoing && !medication) return setError('Informe a medicação intracanal.');
    if (!finished && !ongoing) return setError('Responda se o tratamento foi concluído.');
    const body = {
      attended_at:form.get('attended_at'), tooth:form.get('tooth'), treatment:form.get('treatment'),
      notes:form.get('notes'), completion:outcome, medication:ongoing ? medication : '',
      quote_item_id:plan?.id,
      previous_visit_id:edit?.previous_visit_id ?? previous?.id ?? null,
      // Preserve historical measurements when classifying an older record.
      cement:finished ? form.get('cement') : edit?.cement || '',
      irrigant:finished ? form.get('irrigant') : edit?.irrigant || '',
      canals:finished ? list : edit?.canals || [],
    };
    setBusy(true);
    setError('');
    try {
      const { visit } = await api<{visit:Visit}>(edit ? '/api/visits/'+edit.id : '/api/patients/'+patientId+'/visits', {
        method:edit?'PATCH':'POST', body:JSON.stringify(body),
      });
      saved(visit,add);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  return <Modal title={title} onClose={() => !busy && close()}>
    <form className="stack ed-session" onSubmit={submit}>
      <div className="session-strip"><CalendarDays size={18}/><b>{number}ª sessão</b>
        {previous && <span>Anterior em {formatDate(previous.attended_at)}</span>}
      </div>
      <div className="form-grid">
        <Field label="Data do atendimento">
          <input className="input" type="date" name="attended_at" required min={previous?.attended_at} max={next?.attended_at}
            defaultValue={edit?.attended_at || (continuing ? suggestedDate : date || localDate())} />
        </Field>
        <Field label="Elemento dentário">
          <input className="input" name="tooth" required maxLength={40} placeholder="Ex.: 36"
            readOnly={!!plan || !!previous || !!next} defaultValue={edit?.tooth || plan?.tooth || previous?.tooth || ''} />
        </Field>
      </div>
      <Field label="Tratamento realizado">
        <input className="input" name="treatment" required maxLength={10000} placeholder="Ex.: Tratamento endodôntico"
          defaultValue={edit?.treatment || plan?.description || previous?.treatment || ''} />
      </Field>
      <fieldset className="ed-choice">
        <legend>Tratamento concluído?</legend>
        <div>
          <label><input type="radio" name="completion" required value="completed" checked={finished}
            disabled={!!next} onChange={()=>{setOutcome('completed');setError('');}}/>Sim</label>
          <label><input type="radio" name="completion" required value="ongoing" checked={ongoing}
            onChange={()=>{setOutcome('ongoing');setError('');}}/>Não</label>
        </div>
        {next && <p className="field-hint">Já existe uma sessão posterior. Registre a conclusão na última sessão.</p>}
      </fieldset>
      <fieldset hidden={!finished} disabled={!finished} className="ed-finished">
        <div className="canal-editor"><div className="section-heading"><h3>Odontometria por canal</h3><Button type="button" size="sm" variant="ghost" disabled={canals.length >= 16} onClick={() => setCanals([...canals, newCanal()])}><Plus size={15} />Canal</Button></div>{canals.map((canal, index) => <div className="canal-row" key={index}><Field label="Canal"><input className="input" aria-label={`Canal ${index + 1}`} value={canal.name} placeholder="MV" maxLength={40} onChange={e => setCanals(canals.map((c, i) => i === index ? { ...c, name: e.target.value } : c))} /></Field><Field label="Odontometria"><input className="input" aria-label={`Odontometria canal ${index + 1}`} value={canal.odontometry} placeholder="21 mm" maxLength={80} onChange={e => setCanals(canals.map((c, i) => i === index ? { ...c, odontometry: e.target.value } : c))} /></Field><Field label="LAF"><input className="input" aria-label={`LAF canal ${index + 1}`} value={canal.laf} placeholder="#35" maxLength={80} onChange={e => setCanals(canals.map((c, i) => i === index ? { ...c, laf: e.target.value } : c))} /></Field><button type="button" className="icon-button canal-remove" onClick={() => setCanals(canals.filter((_, i) => i !== index))} aria-label={`Remover canal ${index + 1}`}><X size={17} /></button></div>)}</div>
        <div className="form-grid">
          <Field label="Cimento utilizado"><input className="input" name="cement" maxLength={160} defaultValue={edit?.cement || ''} placeholder="Cimento obturador" /></Field>
          <Field label="Irrigante"><input className="input" name="irrigant" maxLength={500} defaultValue={edit?.irrigant || ''} placeholder="Solução e concentração" /></Field>
        </div>
      </fieldset>
      {ongoing && <div className="ed-medication">
        <Field label="Medicação intracanal">
          <select className="select" value={medicine} required onChange={e=>setMedicine(e.target.value)}>
            <option value="" disabled>Selecione uma opção</option>
            {[...choices,'Outra'].map(option=><option key={option}>{option}</option>)}
          </select>
        </Field>
        <div hidden={medicine !== 'Outra'}><Field label="Qual medicação?">
          <input name="other" className="input" maxLength={300} required={medicine==='Outra'} value={other} onChange={event=>setOther(event.target.value)}/>
        </Field></div>
      </div>}
      <Field label="Observações clínicas"><textarea className="textarea" name="notes" rows={3} maxLength={20000} defaultValue={edit?.notes || ''}/></Field>
      {error && <Notice>{error}</Notice>}
      <div className="modal-actions">
        <Button type="button" variant="secondary" onClick={close} disabled={busy}>Cancelar</Button>
        <Button type="submit" value="save" disabled={busy}><Check size={17}/>{busy ? 'Salvando…' : ongoing ? 'Salvar sessão' : 'Salvar atendimento'}</Button>
      </div>
      {ongoing && !next && <div className="ed-continue">
        <Button type="submit" variant="secondary" value="continue" disabled={busy}><Plus size={17}/>Adicionar nova sessão</Button>
        <p>Salva esta sessão e abre a próxima para o mesmo dente.</p>
      </div>}
    </form>
  </Modal>;
}
