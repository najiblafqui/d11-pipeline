'use client';

// How each counterparty can actually be reached, and the proof: the page on its own site.
export default function Addresses({ leads }) {
  const list = (leads || []).filter((l) => l.route || l.emailStatus);
  if (!list.length) return null;
  const byMail = list.filter((l) => l.route === 'email');
  const byForm = list.filter((l) => l.route === 'form');
  const byPhone = list.filter((l) => l.route === 'phone');
  const unreachable = list.filter((l) => l.route === 'none' || (!l.route && l.emailStatus !== 'verified'));
  const day = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '');

  const Row = ({ l, to, src, meta, cls }) => (
    <div className={'letter-row addr' + (cls ? ' ' + cls : '')}>
      <span className="letter-co">{l.company}</span>
      <span className="letter-to">{to}</span>
      {src ? <a className="letter-src" href={src} target="_blank" rel="noreferrer">{src}</a> : <span className="letter-src" />}
      <span className="letter-at">{meta}</span>
    </div>
  );

  return (
    <section className="letters">
      <div className="letters-head">
        <span>HOW TO REACH THEM</span>
        <span className="letters-note">
          {byMail.length} by email · {byForm.length} by their own form · {byPhone.length} by published number · {unreachable.length} unreachable
        </span>
      </div>
      {byMail.map((l) => (
        <Row key={l.id} l={l} to={l.email} src={l.emailSourceUrl}
          meta={(l.replyStatus ? 'replied · ' : '') + (l.deliveryStatus ? l.deliveryStatus + ' · ' : '') + (l.emailReadAt ? 'read ' + day(l.emailReadAt) : '')} />
      ))}
      {byForm.map((l) => (
        <Row key={l.id} l={l} src={l.formUrl}
          to={l.formStatus === 'submitted' ? 'form submitted ' + day(l.formAt) : 'form: ' + (l.formTitle || 'contact form')}
          meta={l.formStatus === 'submitted' ? (l.formRef || 'accepted') : 'form on their own site'} />
      ))}
      {byPhone.map((l) => (
        <Row key={l.id} l={l} to={l.phone} src={l.phoneUrl}
          meta={l.phoneUrl ? 'published number' : ''} />
      ))}
      {unreachable.map((l) => (
        <Row key={l.id} l={l} to="unreachable" cls="none"
          meta={l.emailReason || 'no email, no form, no published number'} />
      ))}
    </section>
  );
}
