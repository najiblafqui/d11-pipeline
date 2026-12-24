import { NextResponse } from 'next/server';
import { sql } from '../../../lib/db';
import { FORM_NOTE } from '../../../lib/formnote';

export const dynamic = 'force-dynamic';

// The contact route: what a counterparty actually offers, and one submission per company, ever.
// GET  ?key=...            -> every lead with its route (email / form / phone / none)
// POST ?key=... {company}  -> record a form submission that was really made on their own site
//      {company, blocked}  -> record that the form could not be used (captcha, login, phone check)

async function allowed(key) {
  const q = sql();
  const rows = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
  return rows.length && String(rows[0].value) === String(key);
}

export async function GET(req) {
  const url = new URL(req.url);
  if (!(await allowed(url.searchParams.get('key') || ''))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const q = sql();
  const rows = await q`SELECT company, route, email, email_source_url, form_url, form_title, form_status, form_ref, form_at, phone, phone_url, email_reason, delivery_status, reply_status, reply_note, reply_at
    FROM leads ORDER BY route NULLS LAST, company`;
  return NextResponse.json({ count: rows.length, formNote: FORM_NOTE, leads: rows });
}

export async function POST(req) {
  const url = new URL(req.url);
  if (!(await allowed(url.searchParams.get('key') || ''))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const company = String(body.company || '').trim();

  // A counterparty found by hand, recorded with its evidence, before any letter exists.
  if (body.create) {
    try {
      const q0 = sql();
      const inTwoDays = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
      await q0`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sector text DEFAULT ''`;
      const rows0 = await q0`INSERT INTO leads (company, country, sector, stage, next_action, next_date, owner, source_url, notes, site, route, phone, phone_url, email_reason)
        VALUES (${company}, ${String(body.country || '')}, ${String(body.sector || '')}, 'New',
                ${String(body.next_action || 'Decider du canal: aucun email publie, ecrire par courrier')}, ${inTwoDays}, 'Forge',
                ${String(body.site || '')}, ${String(body.notes || '')}, ${String(body.site || '')},
                ${String(body.route || 'none')}, ${String(body.phone || '')}, ${String(body.phone_url || '')},
                ${String(body.reason || '')})
        RETURNING id, company, route, phone`;
      return NextResponse.json({ ok: true, created: rows0[0] }, { status: 201 });
    } catch (e) {
      return NextResponse.json({ error: 'create failed: ' + e.message }, { status: 500 });
    }
  }

  if (!company) return NextResponse.json({ error: 'company required' }, { status: 400 });
  const q = sql();
  const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const all = await q`SELECT id, company, form_status FROM leads ORDER BY created_at DESC`;
  const want = norm(company);
  const l = all.find((r) => norm(r.company).includes(want)) || null;
  if (!l) return NextResponse.json({ error: 'lead not found', tried: company }, { status: 404 });
  if (body.hold) {
    // He decided not to write: the file and the wording stay, the letter never goes out.
    await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS outreach_hold text DEFAULT ''`;
    const letter = String(body.hold.letter || '');
    await q`UPDATE leads SET outreach_hold = ${String(body.hold.reason || 'held by his decision').slice(0, 300)},
        notes = trim(coalesce(notes, '') || ${letter ? '\n\nLETTRE REDIGEE (non envoyee, gardee au dossier):\n' + letter : ''}),
        updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, held: true });
  }
  if (body.sent) {
    // A letter that actually left: keep its id so the panel and the brief can prove it.
    const v = body.sent;
    await q`INSERT INTO sent_letters (company, email, subject, message_id, sent_at)
      VALUES (${String(v.company || company)}, ${String(v.email || '')}, ${String(v.subject || '')},
              ${String(v.messageId || '')}, ${v.sentAt || new Date().toISOString()})`;
    return NextResponse.json({ ok: true, company: v.company || company, messageId: v.messageId || '' });
  }
  if (body.unroute) {
    // No usable way in: keep the evidence of what was tried, and stop counting the address as a route.
    await q`UPDATE leads SET route = ${String(body.unroute) || 'none'}, email = '', email_source_url = '',
        email_source_title = '', email_status = 'not published', email_reason = ${String(body.reason || '').slice(0, 400)},
        delivery_status = ${String(body.delivery || 'bounced')}, updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, route: body.unroute || 'none' });
  }
  if (body.reply) {
    await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_status text DEFAULT ''`;
    await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_note text DEFAULT ''`;
    await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_at timestamptz`;
    await q`UPDATE leads SET reply_status = ${String(body.reply.status || 'replied').slice(0, 20)},
        reply_note = ${String(body.reply.note || '').slice(0, 400)}, reply_at = now(), updated_at = now()
      WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, reply: body.reply.status || 'replied' });
  }
  if (body.delivery) {
    // What the mail system said about a letter that was sent: delivered, bounced, delayed, or no signal.
    await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS delivery_status text DEFAULT ''`;
    const st = String(body.delivery).slice(0, 20);
    await q`UPDATE leads SET delivery_status = ${st}, email_reason = ${String(body.note || '').slice(0, 240)}, updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, delivery: st });
  }
  if (body.clearform) {
    await q`UPDATE leads SET form_status = '', form_ref = '', form_at = NULL, updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, status: 'form record cleared' });
  }
  if (l.form_status === 'submitted') {
    return NextResponse.json({ refused: 'already submitted', company: l.company }, { status: 409 });
  }
  if (body.site) {
    // A resolved official site, with the evidence that the page is the entity we hold.
    await q`UPDATE leads SET site = ${String(body.site)}, route = '', email_status = '', form_status = '',
        form_ref = '', form_at = NULL, email_reason = ${String(body.evidence || 'site resolved, to be checked')}, updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, status: 'site set', site: body.site });
  }
  if (body.verified && body.verified.email && body.verified.url) {
    // A read that already happened today, put back with its own evidence (URL, page title, read date).
    const v = body.verified;
    await q`UPDATE leads SET email = ${String(v.email)}, email_source_url = ${String(v.url)},
        email_source_title = ${String(v.title || '')}, email_read_at = ${v.readAt || new Date().toISOString()},
        email_status = 'verified', email_reason = ${String(v.note || '')}, route = 'email', updated_at = now()
      WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, status: 'verified', email: v.email, url: v.url });
  }
  if (body.reset) {
    await q`UPDATE leads SET route = '', email_status = '', form_status = '', form_ref = '', form_at = NULL, email_reason = 'reset for a fresh check', updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, status: 'reset' });
  }
  if (body.blocked) {
    await q`UPDATE leads SET form_status = 'blocked', form_ref = ${String(body.blocked).slice(0, 240)}, form_at = now(), updated_at = now() WHERE id = ${l.id}`;
    return NextResponse.json({ ok: true, company: l.company, status: 'blocked' });
  }
  const ref = String(body.reference || body.note || 'accepted, no reference shown').slice(0, 240);
  await q`UPDATE leads SET form_status = 'submitted', form_ref = ${ref}, form_at = now(), updated_at = now() WHERE id = ${l.id}`;
  return NextResponse.json({ ok: true, company: l.company, status: 'submitted', reference: ref });
}
