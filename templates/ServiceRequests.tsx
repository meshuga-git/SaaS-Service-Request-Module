'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getRequestClient } from './adapter';
import { config } from './config';
import { emptyInput, normalize, validate } from './model';
import type { Errors, RequestInput, RequestRow } from './model';
import styles from './requests.module.css';

const fields = 'id,subject,description,category,status,created_at';
const pageSize = config.pageSize;
type SessionState = 'loading' | 'signed-out' | 'ready' | 'error';

export default function ServiceRequests() {
  const [session, setSession] = useState<SessionState>('loading');
  const [input, setInput] = useState<RequestInput>(emptyInput);
  const [errors, setErrors] = useState<Errors>({});
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [notice, setNotice] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [page, setPage] = useState(0);
  const client = useRef<SupabaseClient | null>(null);
  const owner = useRef<string | null>(null);
  const epoch = useRef(0);
  const serial = useRef(0);
  const submitting = useRef(false);
  const active = useRef(false);

  async function load(db: SupabaseClient, uid: string, target: number, generation: number) {
    const request = ++serial.current;
    setLoading(true); setHistoryError('');
    try {
      const { data, error } = await db.from(config.table).select(fields)
        .eq('owner_id', uid).order('created_at', { ascending: false })
        .order('id', { ascending: false }).range(target * pageSize, (target + 1) * pageSize);
      if (error) throw error;
      if (!active.current || generation !== epoch.current || request !== serial.current) return;
      const result = (data ?? []) as RequestRow[];
      setRows(result.slice(0, pageSize)); setHasMore(result.length > pageSize); setPage(target);
    } catch {
      if (active.current && generation === epoch.current && request === serial.current) {
        setRows([]); setHasMore(false); setHistoryError('Could not load requests. Please retry.');
      }
    } finally {
      if (active.current && generation === epoch.current && request === serial.current) setLoading(false);
    }
  }

  useEffect(() => {
    active.current = true;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let eventSeen = false;
    function changeUser(db: SupabaseClient, uid: string | null) {
      if (disposed) return;
      if (owner.current === uid && uid !== null) return;
      owner.current = uid;
      const generation = ++epoch.current;
      ++serial.current;
      submitting.current = false;
      setBusy(false); setRows([]); setHasMore(false); setPage(0); setLoading(false);
      setInput(emptyInput); setErrors({}); setNotice(''); setHistoryError('');
      setSession(uid ? 'ready' : 'signed-out');
      if (timer) clearTimeout(timer);
      // Do not await Supabase calls inside onAuthStateChange (auth lock).
      if (uid) timer = setTimeout(() => { if (!disposed && generation === epoch.current) void load(db, uid, 0, generation); }, 0);
    }
    void (async () => {
      try {
        const db = await getRequestClient();
        if (disposed) return;
        client.current = db;
        const { data: subscription } = db.auth.onAuthStateChange((_event, current) => {
          eventSeen = true;
          changeUser(db, current?.user.id ?? null);
        });
        unsubscribe = () => subscription.subscription.unsubscribe();
        const { data, error } = await db.auth.getSession();
        if (disposed || eventSeen) return;
        if (error) throw error;
        changeUser(db, data.session?.user.id ?? null);
      } catch {
        if (!disposed && !eventSeen) setSession('error');
      }
    })();
    return () => {
      disposed = true; active.current = false; ++epoch.current; ++serial.current;
      owner.current = null; client.current = null; submitting.current = false;
      if (timer) clearTimeout(timer); unsubscribe?.();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = client.current; const uid = owner.current;
    if (!db || !uid || submitting.current) return;
    const problems = validate(input);
    setErrors(problems); setNotice('');
    if (Object.keys(problems).length) return;
    const generation = epoch.current;
    submitting.current = true; setBusy(true);
    try {
      // Bind submission to the captured account; RLS rejects a different authenticated account.
      const { error } = await db.from(config.table).insert({ ...normalize(input), owner_id: uid });
      if (error) throw error;
      if (!active.current || generation !== epoch.current) return;
      setInput(emptyInput); setNotice('Request submitted.');
      await load(db, uid, 0, generation);
    } catch {
      if (active.current && generation === epoch.current)
        setNotice('Submission could not be confirmed. Refresh history before retrying to avoid duplicates.');
    } finally {
      if (active.current && generation === epoch.current) { submitting.current = false; setBusy(false); }
    }
  }

  function refresh(target = page) {
    if (client.current && owner.current && !loading && !busy) void load(client.current, owner.current, target, epoch.current);
  }
  if (session === 'loading') return <section className={styles.root} aria-busy="true">Checking sign-in…</section>;
  if (session === 'error') return <section className={styles.root} role="alert">Could not initialize requests. Reload the page or contact support.</section>;
  if (session === 'signed-out') return <section className={styles.root}><h1>{config.title}</h1><p>Sign in using your existing account to continue.</p></section>;
  return <section className={styles.root}>
    <h1>{config.title}</h1>
    <form className={styles.panel} onSubmit={submit} noValidate>
      <h2>New request</h2>
      <fieldset disabled={busy} className={styles.fieldset}>
        <label>Subject<input required value={input.subject} onChange={e => setInput({...input, subject:e.target.value})} aria-invalid={!!errors.subject} aria-describedby={errors.subject ? 'sr-subject-error' : undefined}/></label>
        {errors.subject && <span className={styles.error} id="sr-subject-error">{errors.subject}</span>}
        <label>Description<textarea required rows={5} value={input.description} onChange={e => setInput({...input, description:e.target.value})} aria-invalid={!!errors.description} aria-describedby={errors.description ? 'sr-description-error' : undefined}/></label>
        {errors.description && <span className={styles.error} id="sr-description-error">{errors.description}</span>}
        <label>Category<select required value={input.category} onChange={e => setInput({...input, category:e.target.value})} aria-invalid={!!errors.category} aria-describedby={errors.category ? 'sr-category-error' : undefined}><option value="">Select category</option>{config.categories.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
        {errors.category && <span className={styles.error} id="sr-category-error">{errors.category}</span>}
        <button type="submit">{busy ? 'Submitting…' : 'Submit request'}</button>
      </fieldset>
      <p role="status" aria-live="polite">{notice}</p>
    </form>
    <section className={styles.panel} aria-busy={loading}>
      <div className={styles.bar}><h2>Your requests</h2><button type="button" disabled={loading || busy} onClick={() => refresh()}>Refresh</button></div>
      {historyError && <p role="alert" className={styles.error}>{historyError}</p>}
      {loading && <p role="status">Loading requests…</p>}
      {!loading && !historyError && rows.length === 0 && <p>{page ? 'No requests on this page.' : 'No requests submitted yet.'}</p>}
      <ul className={styles.history}>{rows.map(row => <li key={row.id}>
        <div className={styles.bar}><strong>{row.subject}</strong><span className={styles.status}>{row.status}</span></div>
        <p className={styles.description}>{row.description}</p>
        <small>{row.category} · <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleString()}</time></small>
      </li>)}</ul>
      <div className={styles.bar}><button type="button" disabled={page === 0 || loading || busy} onClick={() => refresh(page - 1)}>Previous</button><span>Page {page + 1}</span><button type="button" disabled={!hasMore || loading || busy} onClick={() => refresh(page + 1)}>Next</button></div>
    </section>
  </section>;
}
