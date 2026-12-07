/* PAXT ON THE SERVER: the open record and its count.

   A PAXT is an agreement between communities, written as one plain-text document. A partner says so by signing one
   line with a wallet they already hold (the protocol is api/_paxt-core.mjs, a byte-for-byte copy of the reference
   implementation). This file keeps the open record and counts it:

     - It holds no key and moves no funds. It reads signatures; it never makes one.
     - Every entry is checked before it is kept: the line belongs to the document, the signature is that address's
       (Dash's own library, the same check as Dash Core's verifymessage), and the address carries a vote on the
       public masternode list. A key with no masternode cannot write here, which is also what keeps strangers out.
     - The record is a public file in the Dasha-AI repo (PAXT/<id>.json). Each entry names the one before it, so a
       removed or reordered entry shows. Anyone can fetch the file, check each signature in their own Dash Core
       (File, Verify message) and count again.
     - Signed lines come in through the web page, never through a Telegram room: a line posted in a room would tie
       a person's Telegram name to their masternode for everyone there.

   The names PAXT, Dash PAXT and Telepaxt are August's (2026-11-12). */
const { Message, Address, PrivateKey } = require('@dashevo/dashcore-lib');
const { quiet } = require('./_learn.js');
const guard = require('./_guard.js');   /* keys, recovery phrases, signatures, lines and addresses, found by code (step 04) */

const REPO = 'InitiumBuilders/Dasha-AI';
const GH = 'https://api.github.com/repos/' + REPO + '/contents/';
const DIR = 'PAXT/';
const SITE = 'https://www.dashsupport.team';
const RPC = () => process.env.DASH_RPC_URL || 'https://rpc.digitalcash.dev/';
/* the host alone: a node address that carries a user name or a password must never reach a public record */
function hostOf(u) { try { return new URL(u).host; } catch (e) { return 'a Dash Core node'; } }
const LIST_AGE_MS = 10 * 60e3;
const MAX_PER_KEY = 6, MAX_ENTRIES = 6000, MAX_NEW_PER_DAY = 12;
/* one key opens four records a day at most, so no one key uses up the site's twelve, and a poll among a PAXT's
   partners is never stopped by the site's cap (the server skeptic) */
const MAX_NEW_PER_KEY = 4;
/* ids a line never opens: the server's own two files (S-02), and the records the team posts itself with
   post-keys-apart.mjs, which writes the record directly (S-09, cross-06). Under a kept id only a poll among its
   partners opens, and only once the team's record is there. */
const CONTROL = new Set(['index', 'follow']);
const RESERVED = new Set(['dash-keys-apart']);
/* characters a reader cannot see, the set Dasha's check warns on: no record opens with one (PAGE-03) */
const UNSEEN_DOC = /[\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2060}-\u{2064}\u{2066}-\u{2069}\u{FEFF}\u{E0000}-\u{E007F}]/u;
/* the ids whose head is posted to the team's group (the witness, below), and how long a post may hold up an answer */
const FOLLOW = DIR + 'follow.json';
let postMs = 6000;

let coreP = null;
const core = () => coreP || (coreP = import('./_paxt-core.mjs'));

/** true when sig is that address's signature of that line, in Dash's signed-message format */
function verify(address, line, sig) {
  try { return new Message(String(line)).verify(String(address), String(sig)) === true; } catch (e) { return false; }
}

const HDRS = () => ({ Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, 'User-Agent': 'dasha-paxt', Accept: 'application/vnd.github+json' });
/* Every GitHub read is kept in this instance with the ETag GitHub sent, and the next read of that path sends it back.
   When nothing changed GitHub answers 304, and a 304 is not counted against the token's hourly limit. So reading an
   unchanged record, the list or the follow file again costs nothing, and a flood of page reads cannot spend the
   token that PAXT intake, the hours ledger and the ballot record share (round 2, gap 10). Measured on GitHub on
   2026-12-07: the 304 came back under a different ?t=, and the count left on the token did not move. */
const ghKept = new Map();
let ghKeptBytes = 0;
const KEPT_MAX = 16e6, KEPT_ONE = 4e6;
function dropRead(path) { const k = ghKept.get(path); if (k) { ghKeptBytes -= k.bytes; ghKept.delete(path); } }
function keepRead(path, r, val, bytes) {
  dropRead(path);
  const etag = r.headers && typeof r.headers.get === 'function' ? r.headers.get('etag') : null;
  if (!etag || bytes > KEPT_ONE) return;
  ghKept.set(path, { etag, val, bytes }); ghKeptBytes += bytes;
  for (const p of ghKept.keys()) { if (ghKeptBytes <= KEPT_MAX) break; dropRead(p); }   /* the oldest go first */
}
/* one read that sends back the ETag this instance holds for the path; on a 304, `kept` is the value kept with it */
async function ghRead(path) {
  const k = ghKept.get(path);
  const r = await fetch(GH + path + '?t=' + Date.now(), { headers: k ? Object.assign({}, HDRS(), { 'If-None-Match': k.etag }) : HDRS() });
  return { r, kept: r.status === 304 && k ? k.val : null };
}
async function ghGet(path) {
  try {
    const { r, kept } = await ghRead(path);
    if (kept) return Object.assign({}, kept);
    if (r.status === 404) { dropRead(path); return { text: null, sha: null, missing: true }; }
    if (!r.ok) return { text: null, sha: null, failed: true };
    const d = await r.json();
    let val;
    /* past 1 MB GitHub gives no content inline (encoding "none"): read the raw file, or a big record would read as
       missing and could never close (S-08) */
    if (d && d.encoding === 'none' && d.sha) {
      const raw = await fetch(GH + path + '?t=' + Date.now(), { headers: Object.assign({}, HDRS(), { Accept: 'application/vnd.github.raw' }) });
      if (!raw.ok) return { text: null, sha: null, failed: true };
      val = { text: await raw.text(), sha: d.sha };
    } else val = { text: Buffer.from(d.content || '', 'base64').toString('utf8'), sha: d.sha || null };
    keepRead(path, r, val, Buffer.byteLength(val.text));
    return Object.assign({}, val);
  } catch (e) { return { text: null, sha: null, failed: true }; }
}
/* Whether a record's file is in PAXT/, from the folder's listing, read through the same ETags. A read that finds no
   file is counted against the token every time (measured 2026-12-07), so a page read for an id with no file is
   answered from the listing. null when that cannot be told (no folder yet, a failed read, or a listing that may be
   cut short at 1,000 files): the record is then read as before. */
async function listed(id) {
  const folder = DIR.slice(0, -1);
  try {
    const { r, kept } = await ghRead(folder);
    let names = kept && kept.names;
    if (!names) {
      if (r.status === 404) dropRead(folder);
      if (!r.ok) return null;
      const arr = await r.json();
      if (!Array.isArray(arr) || arr.length >= 1000) return null;
      names = arr.filter((f) => f && f.type === 'file').map((f) => String(f.name));
      keepRead(folder, r, { names }, names.join('').length + 8 * names.length);
    }
    return names.includes(fileOf(id).slice(DIR.length));
  } catch (e) { return null; }
}
async function ghPut(path, content, message, sha) {
  try {
    const body = { message, content: Buffer.from(content).toString('base64'), committer: { name: 'Dasha PAXT', email: 'Help@DashSupport.Team' } };
    if (sha) body.sha = sha;
    const r = await fetch(GH + path, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, HDRS()), body: JSON.stringify(body) });
    return r.status;
  } catch (e) { return 0; }
}

/* ---------- the masternode list: who has a voice, read from a public Dash Core node ---------- */
let listCache = null;
async function rpc(method, params) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(RPC(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, params: params || [] }), signal: ctl.signal });
    const d = await r.json();
    if (!d || d.error) throw new Error(method + ' failed');
    return d.result;
  } finally { clearTimeout(timer); }
}
/* one read at a time: callers that arrive together share it, so a wave of page loads makes one read of the node
   (S-04) */
let listP = null;
async function readList() {
  if (listCache && Date.now() - listCache.at < LIST_AGE_MS) return listCache;
  if (!listP) listP = readListNow().finally(() => { listP = null; });
  return listP;
}
async function readListNow() {
  const height = await rpc('getblockcount');
  const list = await rpc('masternodelist', ['json']);
  if (!list || typeof list !== 'object' || Object.keys(list).length < 100) throw new Error('the masternode list came back empty');
  const hash = await rpc('getblockhash', [height]);
  listCache = { at: Date.now(), list, height, hash, source: hostOf(RPC()) };
  return listCache;
}

/* a poll's '/' becomes '__': an id holds no underscore, so no plain id can share a poll's file (S-03) */
const fileOf = (id) => DIR + String(id).replace('/', '__') + '.json';
const ADDRESS = /^[X7][1-9A-HJ-NP-Za-km-z]{25,34}$/;
const SIG = /^[A-Za-z0-9+/]{80,96}={0,2}$/;
const fail = (status, error) => ({ status, body: { ok: false, error } });

async function readRecord(id) {
  const g = await ghGet(fileOf(id));
  if (g.failed) return { failed: true };
  if (g.missing || !g.text) return { missing: true };
  try { return { rec: JSON.parse(g.text), sha: g.sha }; } catch (e) { return { failed: true }; }
}

/** who may speak in this document, and how much: the list by the document's voice, or the partners of its PAXT */
async function electorate(P, terms, L) {
  const E = P.electorateOf(L.list, terms.voice);
  if (terms.electorate !== 'partners') return { weightOf: (a) => E.weights.get(a) || 0, total: E.total, nodes: E.nodes, hash: await P.electorateHash(E.weights) };
  const parent = await readRecord(terms.parent);
  if (!parent.rec) return { error: 'The PAXT this sits inside (' + terms.parent + ') has no record yet.' };
  const pr = P.parseDoc(parent.rec.doc);
  if (!pr.ok) return { error: 'The PAXT this sits inside could not be read.' };
  if (pr.terms.voice !== terms.voice) return { error: 'A poll among partners must use the voice of its PAXT (' + pr.terms.voice + ').' };
  const pd = await P.digestOf(parent.rec.doc);
  const partners = await P.partnersOf({ terms: pr.terms, digestShort: pd.short, ballots: parent.rec.ballots || [], weightOf: (a) => E.weights.get(a) || 0 });
  const w = new Map([...E.weights].filter(([a]) => partners.has(a)));
  let total = 0; for (const x of w.values()) total += x;
  return { weightOf: (a) => w.get(a) || 0, total, nodes: partners.size, hash: await P.electorateHash(w) };
}

/** a record's count: the core's count, and for a PAXT the keys whose counted choice is join */
async function tally(P, terms, short, ballots, E) {
  const count = await P.count({ terms, digestShort: short, ballots, weightOf: E.weightOf, total: E.total });
  /* count() gives every key that spoke, leave included; the sentence names the keys that joined (partnersOf).
     It rides in the count, so a closing count keeps it. */
  if (terms.kind === 'paxt') count.joinedKeys = (await P.partnersOf({ terms, digestShort: short, ballots, weightOf: E.weightOf })).size;
  return count;
}

/* ---------- the electorate file: who speaks for a voice, for the page to search on the visitor's own device ---------- */
const FILE_VOICES = ['voting', 'owner'];
/** GET ?electorate=voting|owner. Every address that speaks for that voice on the list the server reads, with its votes
    (Regular 1, Evo 4, summed over enabled nodes), sorted by address. flags bit 1: the address is also the owner address
    of an enabled node it speaks for (for the owner voice: also that node's voting address). No request names an
    address, so the server never learns which address anyone looks up, and every caller gets the same bytes. */
async function electorateFile(voice) {
  const P = await core();
  if (!FILE_VOICES.includes(voice)) return fail(400, 'Only the voting and owner voices have an electorate file.');
  let L; try { L = await readList(); } catch (e) { return fail(503, 'The masternode list could not be read just now.'); }
  const E = P.electorateOf(L.list, voice), field = voice + 'address', same = new Set();
  const part = () => ({ nodes: 0, votes: 0 }), put = (k, w) => { k.nodes++; k.votes += w; };
  /* the two articles of Keys Apart that the list shows, over the enabled nodes. paidToCollateral counts the nodes
     paid TO their own collateral address (payee equals collateraladdress), not the others; both counts the nodes
     that keep voting apart and are paid elsewhere. The page reads them so. */
  const keysApart = { height: L.height, enabled: 0, votes: 0, votingApart: part(), paidToCollateral: part(), both: part() };
  for (const e of Object.values(L.list)) {
    if (!e || e.status !== 'ENABLED') continue;
    const w = e.type === 'Evo' ? 4 : 1;
    const apart = !!(e.votingaddress && e.owneraddress && e.votingaddress !== e.owneraddress);
    const toCollateral = !!(e.payee && e.collateraladdress && e.payee === e.collateraladdress);
    keysApart.enabled++; keysApart.votes += w;
    if (apart) put(keysApart.votingApart, w);
    if (toCollateral) put(keysApart.paidToCollateral, w);
    if (apart && !toCollateral) put(keysApart.both, w);
    if (typeof e[field] === 'string' && e[field] && e.votingaddress && e.votingaddress === e.owneraddress) same.add(e[field]);
  }
  /* one address per row. A field holding several addresses (Dash Core 24 lists a shared masternode's owners in one
     field) is left out: no one key signs for it. Its votes stay in total, as the count has them. */
  const rows = [...E.weights.entries()].filter(([a]) => ADDRESS.test(a)).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).map(([a, w]) => [a, w, same.has(a) ? 1 : 0]);
  return { status: 200, body: { ok: true, voice, height: L.height, at: new Date(L.at).toISOString(), source: L.source, total: E.total, nodes: E.nodes, rows, keysApart } };
}

/* ---------- the role an address plays on the list, named when it carries no vote for a document ---------- */
const ROLES = [['owner', 'owneraddress'], ['voting', 'votingaddress'], ['payout', 'payee'], ['collateral', 'collateraladdress']];
function rolesOf(list, address) {
  const on = {}, off = [], shared = {};
  for (const [k, e] of Object.entries(list || {})) {
    if (!e) continue;
    for (const [role, field] of ROLES) {
      /* a field can list several addresses (Dash Core 24 writes a shared masternode's owners that way): one of them is
         a share, and no single key signs for that field */
      const v = e[field], share = v !== address && typeof v === 'string' && v.includes(',') && v.split(',').some((x) => x.trim() === address);
      if (v !== address && !share) continue;
      if (e.status !== 'ENABLED') off.push({ role, share, status: String(e.status || '').replace(/[^A-Z_]/g, '').slice(0, 20) });
      else (share ? (shared[role] = shared[role] || new Set()) : (on[role] = on[role] || new Set())).add(k);
    }
  }
  return { on, off, shared };
}
const andList = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
const enabledNodes = (n) => (n === 1 ? 'an enabled masternode' : n + ' enabled masternodes');
/* The sentence after "carries no vote": what the list says that address is. The signature was checked first, so the
   person holds that key, and the list is public. It says what did not match and never asks anyone to sign again. */
function roleNote(list, address, terms) {
  const { on, off, shared } = rolesOf(list, address), voice = terms.voice;
  if (terms.electorate === 'partners' && on[voice]) return ' On the masternode list, that address is the ' + voice + ' address of ' + enabledNodes(on[voice].size) + '. It is not a partner of ' + terms.parent + ' now.';
  const roles = ROLES.map((r) => r[0]).filter((r) => r !== voice && on[r]), parts = [];
  /* roles held on the same nodes are named together; otherwise each role with its own count */
  if (roles.length && roles.every((r) => on[r].size === on[roles[0]].size && [...on[r]].every((k) => on[roles[0]].has(k)))) parts.push('the ' + andList(roles) + ' address of ' + enabledNodes(on[roles[0]].size));
  else roles.forEach((r, i) => parts.push('the ' + r + ' address of ' + (i ? on[r].size : enabledNodes(on[r].size))));
  /* a share of a field that lists several addresses is named for every role, the voice's own included */
  ROLES.map((r) => r[0]).filter((r) => shared[r]).forEach((r) => parts.push('one of the ' + r + ' addresses of ' + (shared[r].size === 1 ? 'a shared enabled masternode' : shared[r].size + ' shared enabled masternodes')));
  const down = off.filter((x) => x.role === voice && !x.share), st = [...new Set(down.map((x) => x.status))], one = st.length === 1 && st[0];
  if (down.length) parts.push('the ' + voice + ' address of ' + (down.length === 1 ? (one ? 'a ' + one + ' masternode' : 'a masternode that is not enabled') : down.length + (one ? ' ' + one + ' masternodes' : ' masternodes that are not enabled')));
  if (!parts.length) return off.length ? ' On the masternode list, that address appears only on masternodes that are not enabled.' : ' That address does not appear on the masternode list.';
  return ' On the masternode list, that address is ' + andList(parts) + '.' + (down.length ? ' Only an enabled masternode carries a vote.' : '') + (shared[voice] ? ' In PAXT 1 no single key signs for a shared masternode.' : '');
}

const stateOf = (terms, now) => (now < terms.opens ? 'not open yet' : now >= terms.closes ? 'closed' : 'open');
const day = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

/* ---------- the head, witnessed ----------
   PAXT.md: "Dasha posts the head with each count, so the room is a witness to the record." For each id named in
   PAXT/follow.json, the server posts one message to the team's group when the record takes its first signed line,
   when a line first finds its joined votes at the threshold (so far: PAXT 1 decides at the close), and when the
   closing count is written. These happen inside requests, so nothing runs on a schedule. A post names the record,
   the event, the count, the entries, 32 hex of the head and the list height, and never an address, a key or a signed
   line. It uses the bot and the group the team's other posts use. A post that fails leaves the record as written and
   is not sent again (each event happens once); the room can still ask /paxt for the count. */
async function followed(id) {
  const g = await ghGet(FOLLOW);
  if (!g.text) return false;
  try { const f = JSON.parse(g.text); const ids = Array.isArray(f) ? f : f && f.ids; return Array.isArray(ids) && ids.includes(id); } catch (e) { return false; }
}
/* A post never carries a Dash address, a private key, a signed line or a signature; the whole text is checked before
   it is sent. The check reads the text with invisible characters taken out, and looks for an address (34 characters)
   or a key (51 or 52) inside any longer run of letters and digits as well. */
function roomSafe(text) {
  /* the copy read here has every mark no reader sees taken out: format characters, combining marks and
     default-ignorable characters such as the Hangul fillers (S-07, the server skeptic) */
  const t = String(text).replace(/[\p{Cf}\p{Mn}\p{Me}\p{Default_Ignorable_Code_Point}]/gu, '');
  if (/paxt[12]\s/i.test(t) || /[A-Za-z0-9+/]{80,}/.test(t)) return false;
  /* and step 04's guard: a key (64 hex named as one too), a phrase, a signature, a line or an address */
  const g = guard.scan(t);
  if (g.key || g.phrase || g.signature || g.line || g.address) return false;
  const inside = (w, n, ok) => { for (let i = 0; i + n <= w.length; i++) if (ok(w.slice(i, i + n))) return true; return false; };
  return !t.split(/[^1-9A-HJ-NP-Za-km-z]+/).some((w) => inside(w, 34, (s) => Address.isValid(s)) || inside(w, 51, (s) => PrivateKey.isValid(s)) || inside(w, 52, (s) => PrivateKey.isValid(s)));
}
/* the title is the opener's words: no invisible character, no link and no mention (quiet), and left out if it holds an
   address, a key or a line */
function postTitle(t) {
  const s = quiet(String(t || '').replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, '').replace(/\s+/g, ' ').trim(), 80);
  return roomSafe(s) ? s : '';
}
const EVENT = {
  open: () => 'The first signed line is in the record.',
  threshold: (b) => 'So far the joined votes reach the threshold. The count at the close, ' + day(b.closes) + ', decides.',
  close: (b) => 'It closed ' + day(b.closes) + '. This count is final.',
};
/* before the close a count is a count so far, with no outcome word */
function postCount(b, final) {
  const c = b.count;
  if (!c) return 'Not counted.';
  const when = final ? 'at the close' : 'so far';
  if (b.kind === 'paxt') return 'Joined ' + when + ': ' + c.joined + ' of ' + b.threshold + ' votes needed' + (typeof c.joinedKeys === 'number' ? ', from ' + c.joinedKeys + (c.joinedKeys === 1 ? ' key.' : ' keys.') : '.') + (final ? (c.inForce ? ' In force.' : ' Below its threshold.') : '');
  const votes = 'Votes ' + when + ': ' + Object.keys(c.by).map((k) => k + ' ' + c.by[k]).join(', ') + '.';
  if (!final) return votes;
  return votes + ' ' + (c.elected ? (c.tieAtLastSeat ? 'Tied at the last seat.' : 'Seated: ' + c.elected.join(', ') + '.') : 'Outcome: ' + c.outcome + '.');
}
function witnessText(events, b) {
  const title = postTitle(b.title);
  return [title ? title + ' (' + b.id + ')' : b.id,
    events.map((e) => EVENT[e](b)).join(' '),
    postCount(b, events.includes('close')),
    b.entries + (b.entries === 1 ? ' entry' : ' entries') + '. Head: ' + String(b.head).slice(0, 32),
    'Counted against the masternode list at height ' + b.height + '.',
    SITE + '/paxt?id=' + b.id].join('\n');
}
async function tell(bt, chat, text) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), postMs);
  try {
    const r = await fetch('https://api.telegram.org/bot' + bt + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }), signal: ctl.signal });
    return !!(r && r.ok);
  } catch (e) { return false; } finally { clearTimeout(timer); }
}
/** one post for the events of one write, when the id is followed. Never throws, and never holds the answer longer
    than postMs: the write it reports on has already succeeded. */
async function witness(id, events, make) {
  const bt = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.SUPPORT_CHAT_ID;
  if (!bt || !chat || !events.length) return false;
  let timer;
  const work = (async () => {
    if (!(await followed(id))) return false;
    const text = witnessText(events, await make());
    return roomSafe(text) ? tell(bt, chat, text) : false;
  })().catch(() => false);
  return Promise.race([work, new Promise((r) => { timer = setTimeout(() => r(false), postMs); })]).finally(() => clearTimeout(timer));
}

/** GET: one record, counted. After the closing time the count is taken once against the list as it stands and kept.
    The record's page is the one reader that takes and keeps the closing count, and posts the close: Dasha's tool and a
    room's /paxt and /tally read with { write: false }, so a read there never writes to GitHub or posts (round 2,
    gap 11: "Dasha is read-only", and no stranger's question or minted bot makes a commit). */
async function view(id, opts) {
  const write = !(opts && opts.write === false);
  const P = await core();
  if (!/^[a-z0-9-]{3,40}(\/[a-z0-9-]{1,24})?$/.test(String(id || ''))) return fail(400, 'That is not a PAXT id.');
  if (CONTROL.has(String(id))) return fail(404, 'There is no record with that id.');   /* the server's own files (S-02) */
  /* an id with no file in PAXT/ is answered from the folder's listing, without a read that finds nothing; a record this
     instance has read before is read again straight away (round 2, gap 10) */
  if (!ghKept.has(fileOf(id)) && (await listed(id)) === false) return fail(404, 'There is no record with that id.');
  const got = await readRecord(id);
  if (got.failed) return fail(502, 'The record could not be read just now.');
  if (got.missing) return fail(404, 'There is no record with that id.');
  const rec = got.rec;
  const pr = P.parseDoc(rec.doc);
  if (!pr.ok) return fail(500, 'The record holds a document that no longer reads.');
  /* the record answers only for its own id: a file reached under another name is not that record (the page skeptic) */
  if (pr.terms.id !== String(id)) return fail(404, 'There is no record with that id.');
  const terms = pr.terms, d = await P.digestOf(rec.doc), now = Date.now(), state = stateOf(terms, now);
  const ballots = rec.ballots || [];
  let count = null, list = null, note = null, closedNow = false, late = null;
  if (rec.closed) { count = rec.closed.count; list = rec.closed.list; }
  else {
    try {
      const L = await readList(); const E = await electorate(P, terms, L);
      if (E.error) note = E.error;
      else {
        count = await tally(P, terms, d.short, ballots, E);
        list = { height: L.height, hash: L.hash, at: new Date(L.at).toISOString(), total: E.total, keys: E.nodes, fingerprint: E.hash.slice(0, 32), source: L.source };
        if (state === 'closed' && Math.abs(L.at - terms.closes) > LIST_AGE_MS) {
          /* PAXT 1 takes the count once, at the closing time. This server reads the list at the tip only (the public
             node answers no past height), so a count is the closing count only when its list was read within ten
             minutes of the close. A later reading counts for information, says how late it is, and writes nothing,
             so no change to the list after the close can decide the outcome (the server skeptic, probe-d). */
          late = Math.round((L.at - terms.closes) / 60e3);
          note = 'The count at the closing time was not taken: the masternode list was read ' + late + ' minutes after the close, and it may have changed since. This count is not final.';
        } else if (state === 'closed' && !write) {
          /* a reader that only reads: the count stands as read, not final, and nothing is written or posted */
          note = 'This count is not final: the closing count is kept when the record\'s page is read within ten minutes of the close.';
        } else if (state === 'closed') {
          /* the closing count, taken once and kept with the list it was counted against. It is final only once the
             record holds it: when the write fails, this answer is not final and the next reading counts again. */
          const closed = { at: new Date(now).toISOString(), list, count };
          const put = await ghPut(fileOf(id), JSON.stringify(Object.assign({}, rec, { closed }), null, 1) + '\n', 'paxt: ' + id + ' closed', got.sha);
          if (put === 200 || put === 201) { rec.closed = closed; closedNow = true; }
          else if (put === 409 || put === 422) {
            /* another reading wrote the closing count first: answer with the count the record keeps */
            const again = await readRecord(id);
            if (again.rec && again.rec.closed) { rec.closed = again.rec.closed; count = rec.closed.count; list = rec.closed.list; }
          }
        }
      }
    } catch (e) { note = 'The masternode list could not be read just now, so nothing is counted here. The record below is complete.'; }
  }
  const body = { ok: true, id: terms.id, title: terms.title, kind: terms.kind, voice: terms.voice, options: terms.options, pick: terms.pick,
    threshold: terms.threshold || null, rule: terms.rule || null, seats: terms.seats || null, electorate: terms.electorate || 'list',
    opens: new Date(terms.opens).toISOString(), closes: new Date(terms.closes).toISOString(), state,
    doc: rec.doc, digest: d.full, short: d.short, head: ballots.length ? ballots[ballots.length - 1].hash : d.full, entries: ballots.length,
    count, list, final: !!rec.closed, note, late, opened: rec.opened || null, ballots: ballots.slice(-400),
    file: 'https://github.com/' + REPO + '/blob/main/' + fileOf(id) };
  if (closedNow) await witness(terms.id, ['close'], async () => ({ id: terms.id, title: terms.title, kind: terms.kind, threshold: terms.threshold, closes: terms.closes,
    count, entries: ballots.length, head: body.head, height: list.height }));
  return { status: 200, body };
}

/** GET with no id: the records there are */
async function index() {
  const g = await ghGet(DIR + 'index.json');
  if (g.failed) return fail(502, 'The list of records could not be read just now.');
  /* no list yet is an empty list; a list that does not read as one is unreadable, never "no records" (round 2, gap 10) */
  const rows = g.missing ? [] : listOf(g.text);
  if (!rows) return fail(502, 'The list of records could not be read just now.');
  return { status: 200, body: { ok: true, records: rows } };
}

/** POST: one signed line. With `doc`, and no record under that id yet, the line opens the record. */
async function submit(input) {
  const P = await core();
  /* a wallet can print a signature over two lines; without the break it is the same signature, and the entry keeps it so */
  const address = String((input && input.address) || '').trim(), line = String((input && input.line) || '').trim(), sig = String((input && input.sig) || '').replace(/\s+/g, '');
  if (!ADDRESS.test(address)) return fail(400, 'That is not a Dash address.');
  if (!SIG.test(sig)) return fail(400, 'That is not a signature as Dash wallets write them.');
  const parsed = P.parseLine(line);
  if (!parsed) return fail(400, 'That is not a PAXT line. It should read: paxt1 <id> <choice> <hash>.');
  if (CONTROL.has(parsed.id)) return fail(400, 'That id is kept for the list of records. Choose another id.');
  if (!process.env.GITHUB_TOKEN) return fail(503, 'The open record is not connected on this server.');

  for (let attempt = 0; attempt < 3; attempt++) {
    const got = await readRecord(parsed.id);
    if (got.failed) return fail(502, 'The record could not be read just now. Nothing was recorded.');
    let rec = got.rec, opening = false;
    if (!rec) {
      if (!input.doc) return fail(404, 'There is no record with that id yet. Send the document with the first signed line to open one.');
      if (RESERVED.has(parsed.id)) return fail(403, 'The team posts this record itself. You can sign it once it is on the page.');
      /* what the page refuses, the server refuses too, for a document sent straight here (PAGE-02, step 04's guard) */
      if (guard.secret(String(input.doc))) return fail(400, 'The document looks like it holds a private key or a recovery phrase, so nothing was recorded. Take it out: a record is public for good, and nobody should ever ask you for one.');
      rec = { v: 1, doc: P.canon(String(input.doc)), opened: new Date().toISOString(), ballots: [] };
      const unseenAt = rec.doc.split('\n').map((l, i) => (UNSEEN_DOC.test(l) ? i + 1 : 0)).filter(Boolean);
      if (unseenAt.length) return fail(400, 'The document holds characters a reader cannot see, on line' + (unseenAt.length === 1 ? ' ' : 's ') + unseenAt.slice(0, 6).join(', ') + '. Take them out and read it again.');
      opening = true;
    }
    const pr = P.parseDoc(rec.doc);
    if (!pr.ok) return fail(400, 'The document does not read as a PAXT document: ' + pr.errors.slice(0, 3).join(' '));
    const terms = pr.terms, d = await P.digestOf(rec.doc);
    if (rec.closed) return fail(409, 'This closed on ' + day(terms.closes) + '.');   /* the closing count is in the record */
    if (opening && terms.id !== parsed.id) return fail(400, 'The line is for ' + parsed.id + ' and the document is ' + terms.id + '.');
    const problem = P.lineProblem(terms, d.short, parsed);
    if (problem) return fail(400, problem);
    const now = Date.now(), state = stateOf(terms, now);
    /* an opening line is a line like any other: taken only while the document is open (the server skeptic) */
    if (state !== 'open') return fail(409, state === 'closed' ? 'This closed on ' + day(terms.closes) + '.' : 'This opens on ' + day(terms.opens) + '.');
    if (opening && parsed.id.indexOf('/') > 0) {
      /* a poll inside a PAXT opens only when that PAXT's record is there, and under a kept id only among its partners
         (the server skeptic, cross-06) */
      const parent = parsed.id.split('/')[0], up = await readRecord(parent);
      if (up.failed) return fail(502, 'The record could not be read just now. Nothing was recorded.');
      if (!up.rec) return fail(409, 'The PAXT this poll sits inside (' + parent + ') has no record yet.');
      if (RESERVED.has(parent) && terms.electorate !== 'partners') return fail(403, 'Under the team\'s own record only a poll among its partners opens.');
    }
    if (!verify(address, line, sig)) return fail(400, 'The signature does not match that address and that line. Sign the line exactly as shown, with the address you entered.');
    let L; try { L = await readList(); } catch (e) { return fail(503, 'The masternode list could not be read just now. Nothing was recorded; try again in a minute.'); }
    const E = await electorate(P, terms, L);
    if (E.error) return fail(409, E.error);
    const weight = E.weightOf(address);
    if (!(weight > 0)) return fail(403, 'That address carries no vote here. This document counts the ' + terms.voice + ' key of an enabled masternode' + (terms.electorate === 'partners' ? ' that has joined its PAXT.' : '.') + roleNote(L.list, address, terms));

    const mine = rec.ballots.filter((b) => b.address === address);
    if (mine.some((b) => b.line === line)) return { status: 200, body: { ok: true, already: true, id: terms.id, entries: rec.ballots.length, weight } };
    if (mine.length >= MAX_PER_KEY) return fail(429, 'This key has changed its line ' + MAX_PER_KEY + ' times already. The record keeps the highest revision.');
    if (rec.ballots.length >= MAX_ENTRIES) return fail(429, 'This record is full.');
    if (opening) {
      /* the index is read before anything opens: when it cannot be read as a list, nothing opens (the caps below rest
         on it), and an id it already lists never opens again, so a record whose file is lost cannot be rebuilt by
         anyone from a chosen set of its public signed lines (round 2, gap 10) */
      const ix = await ghGet(DIR + 'index.json');
      const rows = ix.failed ? null : ix.missing ? [] : listOf(ix.text);
      if (!rows) return fail(502, 'The list of records could not be read just now. Nothing was recorded.');
      if (rows.some((r) => r && r.id === parsed.id)) return fail(409, 'A record with this id was opened before and cannot be read now, so it does not open again. The team restores it from the record\'s history.');
      const today = new Date().toISOString().slice(0, 10), todays = rows.filter((r) => String(r.opened || '').slice(0, 10) === today);
      if (todays.filter((r) => r.by === address).length >= MAX_NEW_PER_KEY) return fail(429, 'This key has opened ' + MAX_NEW_PER_KEY + ' records today. Try again tomorrow.');
      if (terms.electorate !== 'partners' && todays.length >= MAX_NEW_PER_DAY) return fail(429, 'Enough new records were opened today. Try again tomorrow.');
    }
    /* the clock again, just before the stamp: the reads above can take seconds on a cold instance, and a line is never
       stamped at or after the closing time (S-06) */
    const at = Date.now();
    if (at >= terms.closes) return fail(409, 'This closed on ' + day(terms.closes) + '.');
    const first = !rec.ballots.length;
    const prev = rec.ballots.length ? rec.ballots[rec.ballots.length - 1].hash : d.full;
    const entry = { at: new Date(at).toISOString(), address, line, sig };
    entry.hash = await P.entryHash(prev, entry);
    rec.ballots.push(entry);
    /* A PAXT's joined votes with this line in. The first line that finds them at the threshold is marked in the record
       (reached, outside the chain like closed), so the room hears of it once. PAXT 1 decides at the close, so until
       then this is a count so far. */
    let count = null, reached = false;
    if (terms.kind === 'paxt' && !rec.reached) {
      count = await tally(P, terms, d.short, rec.ballots, E);
      if (count.joined >= terms.threshold) { rec.reached = { at: entry.at, entries: rec.ballots.length, head: entry.hash, joined: count.joined, height: L.height }; reached = true; }
    }
    const status = await ghPut(fileOf(terms.id), JSON.stringify(rec, null, 1) + '\n', 'paxt: ' + terms.id + (opening ? ' opened' : ' entry ' + rec.ballots.length), got.sha);
    if (status === 200 || status === 201) {
      /* by: the key that opened it, already public as the record's first entry, so one key's openings can be counted */
      if (opening) await addToIndex({ id: terms.id, title: terms.title, kind: terms.kind, voice: terms.voice, short: d.short, opened: rec.opened, closes: new Date(terms.closes).toISOString(), by: address });
      /* the team's group hears of the record's first line and of its threshold reached so far, once each, when
         PAXT/follow.json names the id */
      await witness(terms.id, (first ? ['open'] : []).concat(reached ? ['threshold'] : []), async () => ({ id: terms.id, title: terms.title, kind: terms.kind, threshold: terms.threshold,
        closes: terms.closes, count: count || await tally(P, terms, d.short, rec.ballots, E), entries: rec.ballots.length, head: entry.hash, height: L.height }));
      return { status: 200, body: { ok: true, id: terms.id, opened: opening, entries: rec.ballots.length, head: entry.hash, weight } };
    }
    /* someone else's entry landed first: read again and place this one after it */
    if (status !== 409 && status !== 422) return fail(502, 'The record could not be written just now. Nothing was recorded.');
  }
  return fail(503, 'The record is busy. Nothing was recorded; send the line again.');
}

/* the index as a list, or null when it does not read as one */
function listOf(text) { try { const v = JSON.parse(String(text == null ? '' : text)); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
async function addToIndex(row) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const g = await ghGet(DIR + 'index.json');
    if (g.failed) return;
    /* a missing index starts a new list. One that does not read as a list is never written over: rewritten from
       nothing it would keep only the new row, and every other record would fall off the list (round 2, gap 10) */
    const rows = g.missing ? [] : listOf(g.text);
    if (!rows) { console.log('paxt: index.json does not read as a list, so ' + row.id + ' was not added to it'); return; }
    if (rows.some((r) => r.id === row.id)) return;
    rows.push(row);
    const s = await ghPut(DIR + 'index.json', JSON.stringify(rows, null, 1) + '\n', 'paxt: index ' + row.id, g.sha);
    if (s === 200 || s === 201) return;
  }
}

/* ---------- the Telepaxt: what Dasha says in a room ---------- */
const HELP = 'A Telepaxt is a room for one PAXT: an agreement that masternode owners join by signing one line with a wallet they already hold.\n\n'
  + '/paxt <id>: where a PAXT stands (its text hash, the count, the record)\n'
  + '/signal Question? | choice | choice: a quick poll in this room (admins). It shows where people stand and binds no one.\n\n'
  + 'Signed lines go through the page, never through this room: ' + SITE + '/paxt\n'
  + 'A line posted here would tie your Telegram name to your masternode for everyone in the group.\n\n'
  + 'I hold no keys and move no funds. Every signature can be checked in Dash Core: File, Verify message.';
const IN_ROOM = 'Please keep signed lines out of the room. A line posted here ties your Telegram name to your masternode for everyone in this group. Send it through the page instead: ' + SITE + '/paxt';

function countLine(b) {
  const c = b.count;
  /* in a room nothing follows the count, so the record is pointed to on the page (cross-n2) */
  if (!c) return String(b.note || 'Not counted yet.').replace(' The record below is complete.', ' The whole record is on the page.');
  /* PAXT 1 decides at the close: until the record holds the closing count (final), a count is a count so far and
     names no outcome. After the close, a count read too late to be the closing count says so instead. */
  const sofar = !b.final, late = sofar && b.state === 'closed';
  const LATE = 'Counted after the close, so not final.';
  /* joinedKeys leaves out keys that left (view() above); a count kept without it names no keys */
  if (b.kind === 'paxt') return 'Joined: ' + c.joined + ' of ' + b.threshold + ' votes needed' + (typeof c.joinedKeys === 'number' ? ', from ' + c.joinedKeys + (c.joinedKeys === 1 ? ' key. ' : ' keys. ') : '. ') + (late ? LATE : sofar ? (c.inForce ? 'So far the joined votes reach the threshold. The count at the close decides.' : 'Not in force yet.') : (c.inForce ? 'In force.' : 'Below its threshold.'));
  if (b.kind === 'poll' && b.rule && b.rule.type === 'net') return 'Yes ' + c.by.yes + ', no ' + c.by.no + '. Net ' + c.net + ' of ' + c.needed + ' needed. ' + (late ? LATE : sofar ? 'The count at the close decides.' : c.passes ? 'Passes.' : 'Does not pass.');
  /* a plain poll: who leads so far, and once final the option with the most votes (the page skeptic's nit) */
  if (b.kind === 'poll') return Object.keys(c.by).map((k) => k + ' ' + c.by[k]).join(', ') + '. ' + (late ? LATE : c.quorate ? (c.leader ? (sofar ? 'Leading so far: ' : 'Most votes: ') + c.leader + '.' : (sofar ? 'Tied so far.' : 'Tied.')) : 'Below its quorum of ' + b.rule.quorum + (sofar ? ' so far.' : '.'));
  return 'Votes: ' + Object.keys(c.by).sort((x, y) => c.by[y] - c.by[x]).map((k) => k + ' ' + c.by[k]).join(', ') + '. ' + (late ? LATE : c.tieAtLastSeat ? 'Tied at the last seat' + (sofar ? ' so far.' : '.') : (sofar ? 'Leading so far: ' : 'Seated: ') + c.elected.join(', ') + '.');
}

/** where one PAXT stands, in words anyone can check, from one view() body: the room's reply to /paxt and /tally, and
    Dasha's paxt_records get, which then reads the record once (cross-n3) */
function roomText(b) {
  if (!b || !b.ok) return String((b && b.error) || 'The record could not be read just now.') + '\n\n' + SITE + '/paxt';
  const kind = b.kind === 'paxt' ? 'A Dash PAXT' : b.kind === 'poll' ? 'A poll' : 'An election';
  /* the title is the opener's words: through the witness post's guard, or the id alone (S-01, door-08, cross-03) */
  const shown = postTitle(b.title);
  return (shown ? shown + ' (' + b.id + ')' : b.id) + '\n'
    + kind + ', spoken by ' + b.voice + ' keys' + (b.electorate === 'partners' ? ' of its partners' : '') + '. '
    + (b.state === 'open' ? 'Open until ' + day(Date.parse(b.closes)) + '.' : b.state === 'closed' ? 'Closed ' + day(Date.parse(b.closes)) + (b.final ? '. This count is final.' : '.') : 'Opens ' + day(Date.parse(b.opens)) + '.') + '\n\n'
    + countLine(b) + '\n'
    + (b.count && b.note ? b.note + '\n' : '')
    + (b.list ? 'Counted against the masternode list at height ' + b.list.height + ': ' + b.list.total + ' votes.\n' : '')
    + '\nText hash: ' + b.short + '\nRecord head: ' + String(b.head).slice(0, 32) + ' (' + b.entries + (b.entries === 1 ? ' entry' : ' entries') + ')\n\n'
    + 'Read it, sign one line, and check every signature:\n' + SITE + '/paxt?id=' + b.id;
}

/** the reply to /paxt and /tally in a room: it reads the record, and never writes or posts (round 2, gap 11) */
async function telegram(text) {
  const m = String(text || '').match(/^\/(?:paxt|tally)(?:@\w+)?\s*([a-z0-9-]{3,40}(?:\/[a-z0-9-]{1,24})?)?\s*$/i);
  if (!m) return /paxt1 |[A-Za-z0-9+/]{80,}={0,2}/.test(String(text || '')) ? IN_ROOM : HELP;
  if (!m[1]) return HELP;
  const r = await view(m[1].toLowerCase(), { write: false });
  return roomText(r.body);
}

/** /signal Question? | choice | choice : a quick anonymous poll in the room, for admins. Telegram keeps it; we keep nothing. */
function parseSignal(text) {
  const m = String(text || '').match(/^\/signal(?:@\w+)?\s+([\s\S]+)$/i);
  if (!m) return null;
  const parts = m[1].split('|').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (parts.length < 3 || parts.length > 11) return null;
  if (parts[0].length > 280 || parts.slice(1).some((o) => o.length > 90)) return null;
  return { question: parts[0], options: parts.slice(1) };
}
const SIGNAL_USAGE = 'A Signal poll needs a question and two to ten choices:\n/signal Should we draft a Keys Apart PAXT? | Yes | No | Not yet';

module.exports = { verify, view, index, submit, electorateFile, telegram, parseSignal, HELP, IN_ROOM, SIGNAL_USAGE, fileOf, FOLLOW,
  postTitle, roomSafe, roomText, RESERVED, CONTROL,
  _reset: (o) => { listCache = null; ghKept.clear(); ghKeptBytes = 0; if (o && o.postMs) postMs = o.postMs; } };
