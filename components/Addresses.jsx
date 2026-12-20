'use client';

export default function Addresses({ leads }) {
  const list = (leads || []).filter((l) => l.emailStatus);
  if (!list.length) return null;
  const verified = list.filter((l) => l.emailStatus === 'verified');
  const none = list.filter((l) => l.emailStatus !== 'verified');
  return (
    <section className="letters">
      <div className="letters-head">
        <span>ADDRESSES</span>
        <span className="letters-note">
          {verified.length} published on the counterparty&apos;s own site · {none.length} publish none
        </span>
      </div>
      {verified.map((l) => (
        <div className="letter-row addr" key={l.id}>
          <span className="letter-co">{l.company}</span>
          <span className="letter-to">{l.email}</span>
          <a className="letter-src" href={l.emailSourceUrl} target="_blank" rel="noreferrer">{l.emailSourceUrl}</a>
          <span className="letter-at">{l.emailReadAt ? 'read ' + new Date(l.emailReadAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : ''}</span>
        </div>
      ))}
      {none.map((l) => (
        <div className="letter-row addr none" key={l.id}>
          <span className="letter-co">{l.company}</span>
          <span className="letter-to">no address published</span>
          <span className="letter-src">{l.emailReason || 'its own pages publish no address'}</span>
          <span className="letter-at" />
        </div>
      ))}
    </section>
  );
}
