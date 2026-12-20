'use client';

import { useCallback, useEffect, useState } from 'react';

// The full file per counterparty: who they are, who decides, what is coming, what we put in front
// of them, and what is verified versus what is still unknown. Built from stored, sourced material.
export default function PartnerFiles() {
  const [files, setFiles] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/file', { cache: 'no-store' });
      const d = await res.json();
      setFiles(d.files || []);
    } catch (e) { setFiles([]); }
  }, []);

  const build = useCallback(async () => {
    setBusy(true);
    try { await fetch('/api/file', { method: 'POST' }); await load(); } finally { setBusy(false); }
  }, [load]);

  useEffect(() => { load(); }, [load]);

  return (
    <section className="letters">
      <div className="letters-head">
        <span>PARTNER FILES</span>
        <span className="letters-note">
          {(files || []).length} file{(files || []).length === 1 ? '' : 's'} · sourced only · gaps marked
          <button className="btn small" style={{ marginLeft: 10 }} disabled={busy} onClick={build}>{busy ? 'Building…' : 'Rebuild'}</button>
        </span>
      </div>
      {(files || []).map((f) => (
        <div key={f.lead_id}>
          <div className="letter-row addr">
            <span className="letter-co">{f.company}</span>
            <span className="letter-to">{(f.data && f.data.verified && f.data.verified[0]) ? String(f.data.verified[0]).slice(0, 52) : 'nothing verified yet'}</span>
            <span className="letter-src">{(f.data && f.data.unknowns) ? f.data.unknowns.length + ' unknown(s)' : ''}</span>
            <button className="btn small" onClick={() => setOpenId(openId === f.lead_id ? null : f.lead_id)}>
              {openId === f.lead_id ? 'Close file' : 'Open file'}
            </button>
          </div>
          {openId === f.lead_id ? <pre className="brief">{f.body}</pre> : null}
        </div>
      ))}
      {files && !files.length ? <p className="muted">No file built yet.</p> : null}
    </section>
  );
}
