'use client';

import { useCallback, useEffect, useState } from 'react';

// The second track: investment funds, each one identified on its own page, with its published route.
export default function Funds() {
  const [data, setData] = useState(null);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/funds', { cache: 'no-store' });
      const d = await res.json();
      setData(d);
    } catch (e) { setData({ counts: {}, funds: [] }); }
  }, []);

  useEffect(() => { load(); }, [load]);
  const c = (data && data.counts) || {};
  const funds = (data && data.funds) || [];

  return (
    <section className="letters">
      <div className="letters-head">
        <span>FUNDS</span>
        <span className="letters-note">
          {(c.identified ?? c.ok) || 0} of {c.total || 0} identified on their own site · {c.by_email || 0} email · {c.by_form || 0} form · {c.by_phone || 0} number · {c.none || 0} no route
        </span>
      </div>
      {funds.map((f) => (
        <div key={f.name}>
          <div className="letter-row addr">
            <span className="letter-co">{f.name}</span>
            <span className="letter-to">{f.email || f.form_url || f.phone || (f.route === 'unreachable' ? 'site refused the read' : 'no published route')}</span>
            <span className="letter-src">{f.identity_ok ? (f.asset_class || 'mandate recorded') : (f.note || 'identity not confirmed')}</span>
            <button className="btn small" onClick={() => setOpenId(openId === f.name ? null : f.name)}>
              {openId === f.name ? 'Close' : 'File'}
            </button>
          </div>
          {openId === f.name ? (
            <pre className="brief">{[
              f.name + ' — ' + (f.country || '') + (f.category ? ' · ' + f.category : ''),
              'Site: ' + (f.site || '') + (f.site_title ? ' · ' + f.site_title : ''),
              'Identity: ' + (f.identity_ok ? 'confirmed on its own page' : 'not confirmed'),
              f.site_evidence ? 'Evidence: ' + f.site_evidence : '',
              'Route: ' + (f.route || 'not read yet') + (f.email ? ' · ' + f.email + ' at ' + f.email_source_url : '') + (f.phone ? ' · ' + f.phone : ''),
              'Mandate, as its own page words it: ' + (f.mandate || 'not read yet'),
              'Asset class, derived from keywords on its page: ' + (f.asset_class || 'none found'),
              'Geography, derived from keywords on its page: ' + (f.geography || 'none found'),
              'Ticket: ' + (f.ticket || 'not published'),
              'What we put in front of them: ' + (f.offer || ''),
              'Reason to write: ' + (f.outreach_ok ? f.reason : 'none yet — a fund with no specific reason stays a file and no letter is written'),
              'Letter: ' + (f.outreach_ok ? 'draft to be reviewed before it goes; nothing is sent to a fund without that review' : 'not written'),
            ].filter(Boolean).join('\n')}</pre>
          ) : null}
        </div>
      ))}
      {data && !funds.length ? <p className="muted">No fund recorded yet.</p> : null}
    </section>
  );
}
