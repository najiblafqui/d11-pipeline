'use client';

export default function Brief({ brief, cycle }) {
  if (!brief) {
    return (
      <section className="brief brief-empty">
        <div className="brief-head"><span>MORNING BRIEF</span><span className="brief-date">not written yet</span></div>
        <p className="brief-none">Atlas writes the brief at the end of the morning cycle. Nothing has run today yet.</p>
      </section>
    );
  }
  const d = new Date(brief.createdAt);
  const date = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = cycle && cycle.finishedAt ? new Date(cycle.finishedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <section className="brief">
      <div className="brief-head">
        <span>MORNING BRIEF</span>
        <span className="brief-date">{date}{time ? ' · cycle ' + time : ''}</span>
      </div>
      <pre className="brief-body">{brief.body}</pre>
    </section>
  );
}
