'use client';

export default function Brief({ brief, cycle }) {
  if (!brief) {
    return (
      <section className="brief brief-empty">
        <div className="brief-head"><span>LE BRIEF DU JOUR</span><span className="brief-date">pas encore ecrit</span></div>
        <p className="brief-none">Atlas ecrit le brief a la fin de la ronde du matin. Rien n a encore tourne aujourd hui.</p>
      </section>
    );
  }
  const d = new Date(brief.createdAt);
  const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = cycle && cycle.finishedAt ? new Date(cycle.finishedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <section className="brief">
      <div className="brief-head">
        <span>LE BRIEF DU JOUR</span>
        <span className="brief-date">{date}{time ? ' · ronde de ' + time : ''}</span>
      </div>
      <pre className="brief-body">{brief.body}</pre>
    </section>
  );
}
