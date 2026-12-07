/* POST /api/chat — Dasha's public web endpoint (also the "MCP" programmatic endpoint with x-dasha-token). */
const { askDasha, humanSupport, cleanMessages, mindStatus, modelStatus, VERSION, MODEL, DEEP_MODEL, COUNSEL_MODEL } = require('./_brain.js');
const learn = require('./_learn.js');
const metrics = require('./_metrics.js');
const voice = require('./_voice.js');   /* signs what she said, so /api/voice will read her words and nobody else's */
const guard = require('./_guard.js');   /* a private key or a recovery phrase never reaches the model, the team's group or a public issue */

/* best-effort per-instance rate limiting (protects the credit pool from casual abuse) */
const hits = new Map(); // ip -> [ts]
let dayCount = 0, dayStart = Date.now();
const PER_HOUR = 30, PER_DAY_GLOBAL = 4000;

function limited(ip) {
  if (Date.now() - dayStart > 864e5) { dayCount = 0; dayStart = Date.now(); }
  if (++dayCount > PER_DAY_GLOBAL) return 'Dasha has hit her daily community budget. A human is always available: https://t.me/TheDashSupportTEAM';
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 36e5);
  if (arr.length >= PER_HOUR) return 'You have reached the hourly message limit — give it a little time, or talk to a human: https://t.me/TheDashSupportTEAM';
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return null;
}
/* feedback has its own, tighter limit: each one can reach the team group and the public board */
const fbHits = new Map(); const FB_PER_HOUR = 12;
function feedbackLimited(ip) {
  const now = Date.now(), arr = (fbHits.get(ip) || []).filter((t) => now - t < 36e5);
  if (arr.length >= FB_PER_HOUR) return true;
  arr.push(now); fbHits.set(ip, arr);
  if (fbHits.size > 5000) fbHits.clear();
  return false;
}
/* the caller's address as Vercel saw it; Vercel sets x-vercel-forwarded-for and a client cannot */
function clientIp(req) {
  const h = req.headers || {};
  return String(h['x-vercel-forwarded-for'] || h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || 'unknown').trim();
}

module.exports = async (req, res) => {
  const token = req.headers['x-dasha-token'];
  const isMcp = !!(token && process.env.DASHA_MCP_TOKEN && token === process.env.DASHA_MCP_TOKEN);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-dasha-token');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method === 'GET') {
    /* the pulse. ?pulse=public → the anonymous transparency view, no token (it is all we have).
       ?pulse=1 → the fuller team view, token-gated. Either way, only aggregates exist. */
    if (req.query && req.query.pulse) {
      const snap = await metrics.snapshot(parseInt(req.query.days, 10) || (req.query.pulse === 'public' ? 30 : 7));
      if (req.query.pulse === 'public') {
        res.setHeader('Cache-Control', 'public, max-age=120');
        return res.status(200).json({ ok: true, pulse: metrics.publicRollup(snap) });
      }
      if (!isMcp) return res.status(401).json({ error: 'the full pulse needs x-dasha-token; try ?pulse=public' });
      return res.status(200).json({ ok: true, pulse: metrics.rollup(snap), raw: req.query.raw ? snap : undefined });
    }
    const mind = await mindStatus();
    return res.status(200).json({ ok: true, service: 'dasha-ai',
      models: Object.assign({}, modelStatus(),
        { routing: 'flash answers everything; the pro mind wakes on depth — the words deep/depth/Davara/DashDream/DreamTeam/DashaDream, the commands /Deep and /DST, pasted code, live errors, and judgement work (proposals, leverage, systems thinking)',
          freshness: 'checked against OpenRouter every 6h — a newer dated v4 release that still supports tools is adopted on its own; the pins are the floor' }),
      mind: mind, // version + origin: 'github' proves the live stream is feeding this instance
      learning: learn.sinks(), // honest: is the feedback loop actually closed, or dark?
      analytics: { store: metrics.HAS_SB ? 'Supabase (fleet-wide, queryable)' : (metrics.HAS_KV ? 'KV (fleet-wide)' : 'in-memory per instance — add Supabase (SUPABASE_URL + SUPABASE_SERVICE_KEY) for fleet-wide'),
        principle: 'aggregate only — no question, answer, address or user is ever stored',
        publicPulse: 'GET /api/chat?pulse=public (no token)', teamPulse: 'GET /api/chat?pulse=1 with x-dasha-token' },
      tools: require('./_tools.js').DEFS.map((d) => d.function.name),
      surfaces: ['web', 'telegram', 'x', 'api'],
      voice: { on: voice.ready(), name: 'Navia', endpoint: '/api/voice', rule: 'reads only her own replies, each with its ticket' },
      mcp: 'POST /api/chat with header x-dasha-token', source: 'https://github.com/InitiumBuilders/Dasha-AI' });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }

  /* answer feedback → the learning loop. A reported reason becomes a public issue that,
     when someone closes it by editing PROMPT/, teaches every instance at once. */
  if (body && body.feedback) {
    const f = body.feedback;
    if (!isMcp && feedbackLimited(clientIp(req))) return res.status(429).json({ error: 'Thank you. That is a lot of feedback for one hour; please try again later.' });
    /* a report that holds a private key or a recovery phrase anywhere keeps its words here: only the count travels,
       so the key is never posted to the team's group or filed as a public issue */
    const held = [f.q, f.a, f.note, f.tools].some((x) => guard.secret(String(x == null ? '' : x)));
    /* and every address, signature and signed line in it is masked: the report goes to the team's group and the note
       to a public issue (cross-02, door-03) */
    const m = (x) => (held ? '' : guard.redact(String(x == null ? '' : x)));
    const out = await learn.record({ good: !!f.good, q: m(f.q), a: m(f.a), note: m(f.note), tools: m(f.tools), surface: 'web', ip: isMcp ? null : clientIp(req) });
    metrics.recordFeedback(!!f.good, !!out.filed);
    return res.status(200).json({ ok: true, filed: !!out.filed, url: out.url || null });
  }

  const messages = cleanMessages(body && body.messages);
  if (!messages) return res.status(400).json({ error: 'Send {messages:[{role:"user",content:"…"}]} ending with a user message.' });

  /* the project card — the builder's own note about their build, kept on THEIR device.
     It rides in, shapes the answer, and is never stored: read, used, gone. */
  const project = (body && typeof body.project === 'string')
    ? body.project.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420) : null;

  /* THE KEY GUARD (2026-11-25). A private key or a recovery phrase never reaches the model, or the team's group
     through /human-support. In the newest message, or in the project card that rides with every message, it gets
     her warning and nothing else happens. In an earlier message (the chat sends its history again each time) it
     is replaced by a line saying it was removed. The person's turns are also read together, so a phrase sent in
     halves is held the same way. The card is read as sent and as the model would get it. Addresses, signatures and
     PAXT lines may reach the model here, since no Telegram name comes with them, but never the team's group: a
     support note and a report are masked on the way (cross-02). Nothing caught is logged. */
  const card = (body && typeof body.project === 'string') ? body.project : '';
  const guarded = (said) => res.status(200).json({ reply: said, tools: [], next: [], version: VERSION, say: voice.ticket(said) || undefined, guarded: true });
  if (guard.secret(card) || guard.secret(project || '')) return guarded(guard.CARD_WARNING);
  const newest = messages.length - 1;
  if (guard.secret(messages[newest].content)) return guarded(guard.SECRET_WARNING);
  messages.forEach((m) => { if (guard.secret(m.content)) m.content = guard.HELD_TURN; });
  for (let held; (held = guard.heldTurns(messages));) {
    if (held.indexOf(newest) >= 0) return guarded(guard.SECRET_WARNING);
    held.forEach((i) => { messages[i].content = guard.HELD_TURN; });
  }

  const last = messages[messages.length - 1].content.trim();

  /* server-handled skill: /human-support */
  if (/^\/human[-_ ]?support\b/i.test(last)) {
    /* the limiter comes first here too: this path posts into the team's group, so it is the last one to leave open */
    if (!isMcp) { const held = limited(clientIp(req)); if (held) return res.status(429).json({ error: held }); }
    /* the note goes into the team's group with its addresses, signatures and signed lines masked (door-03, cross-02) */
    const raw = last.replace(/^\/human[-_ ]?support\b/i, '').trim(), note = guard.redact(raw);
    const reply = await humanSupport(note, isMcp ? 'mcp' : 'web', isMcp ? 'team' : clientIp(req));
    return res.status(200).json({ reply: reply + (note !== guard.unseen(raw) ? '\n\nI took the address, signature or signed line out of your note before it went to the team\'s group, which anyone in it can read.' : ''), skill: 'human-support' });
  }

  if (!isMcp) {
    const ip = clientIp(req);
    const stop = limited(ip);
    if (stop) return res.status(429).json({ error: stop });
  }

  const page = (body && typeof body.page === 'string') ? body.page.replace(/[^a-z/-]/gi, '').slice(0, 24) : null;
  /* 4000 is headroom, not spend: the fast mind reasons before it writes, and at 2600 a long
     artifact (a one-page direction, a Wave card) ran out mid-card with ~2,200 tokens spent
     thinking. Tokens are billed as used, so a short answer costs the same. */
  /* a probe (the team's own tests of a fix) is answered like any question but never counted:
     the Pulse counts people helped. Setting it can only lower the count, never raise it. */
  const probe = !!(body && body.probe === true);
  const trace = probe ? [] : null;   /* the team's probes see every model call: which, how long, which won */
  /* stream:true: her steps arrive as server-sent events while she works, then the same final object.
     The stream opens on her first step, so anything refused above this line is still plain JSON. */
  let streaming = false;
  const say = (ev) => { try { res.write('data: ' + JSON.stringify(ev) + '\n\n'); } catch (e) { /* the reader left */ } };
  const onEvent = (body && body.stream === true) ? (ev) => {
    if (!streaming) {
      streaming = true; res.statusCode = 200;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform'); res.setHeader('X-Accel-Buffering', 'no');
    }
    say(ev);
  } : null;
  const out = await askDasha(messages, { maxTokens: 4000, page: page, project: project || null, uncounted: probe, trace: trace, lifeline: probe && body.lifeline === true, onEvent: onEvent,
    deltas: !!(onEvent && body.deltas === true) });   /* deltas:true: her words arrive as she writes them, before the same final object */
  const done = out.error ? { error: out.error, trace: trace || undefined }
    : { reply: out.reply, tools: out.tools || [], depth: out.depth || null,
      next: out.next || [], model: out.model, usage: out.usage, version: VERSION, motion: out.motion || null, say: voice.ticket(out.reply) || undefined,
      schemaFixed: out.schemaFixed || undefined, unitsFixed: out.unitsFixed || undefined, tallyFixed: out.tallyFixed || undefined, textCalls: out.textCalls || undefined, trace: trace || undefined };   /* how many schema rules the gate caught and she fixed */
  if (streaming) { say(Object.assign({ t: out.error ? 'error' : 'done' }, done)); return res.end(); }
  return res.status(out.error ? 502 : 200).json(done);
};
