'use client';

import { useEffect, useState } from 'react';

export default function Unlock() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState('/');

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('next');
    if (p && p.startsWith('/')) setNext(p);
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not unlock.');
      window.location.replace(next);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <div className="lockwrap">
      <form className="lockbox" onSubmit={submit}>
        <div className="mark">D11</div>
        <h1>D11 PIPELINE</h1>
        <p className="locksub">
          Private board for D11 Group and Omega Seventh. Enter the access code once on this
          device.
        </p>
        <label className="locklabel" htmlFor="code">
          Access code
        </label>
        <input
          id="code"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
        />
        {err && <div className="err">{err}</div>}
        <button className="btn primary lockbtn" type="submit" disabled={busy || !code}>
          {busy ? 'Checking…' : 'Unlock'}
        </button>
        <p className="lockfoot">No accounts, no passwords. One code, remembered on this device.</p>
      </form>
    </div>
  );
}
