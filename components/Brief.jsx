'use client';

export default function Brief({ brief, cycle }) {
  if (!brief) {
    return (
      <section className="brief brief-empty">
        <div className="brief-head"><span>بريف الصباح</span><span className="brief-date">مازال ما تكتب</span></div>
        <p className="brief-none" dir="rtl">أطلس كيكتب البريف فآخر روندة الصباح. اليوم مازال ما دارت حتى روندة.</p>
      </section>
    );
  }
  const d = new Date(brief.createdAt);
  const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = cycle && cycle.finishedAt ? new Date(cycle.finishedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <section className="brief">
      <div className="brief-head">
        <span>بريف الصباح</span>
        <span className="brief-date">{date}{time ? ' · روندة ' + time : ''}</span>
      </div>
      <pre className="brief-body" dir="auto">{brief.body}</pre>
    </section>
  );
}
