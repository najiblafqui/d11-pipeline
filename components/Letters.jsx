'use client';

export default function Letters({ letters }) {
  if (!letters || !letters.length) return null;
  return (
    <section className="letters">
      <div className="letters-head">
        <span>LETTERS SENT</span>
        <span className="letters-note">from info@omega7th.com · counterparty, time, message id</span>
      </div>
      <div className="letters-rows">
        {letters.map((l) => (
          <div className="letter-row" key={l.id}>
            <span className="letter-co">{l.company}</span>
            <span className="letter-to">{l.email}</span>
            <span className="letter-at">{new Date(l.sentAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            <span className="letter-id">{l.messageId || 'no id recorded'}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
