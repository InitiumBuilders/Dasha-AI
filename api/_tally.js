/* THE TALLY CHECK (2026-11-25). Every governance number in her reply has to be one a tool returned in this answer, or
   one the person wrote. In governance one wrong figure misleads a vote, and her prompt's rule that she never reports
   a field a result did not carry was checked by nothing. The same pass keeps her silent on outcomes: a sentence that
   says how a named proposal or PAXT will fare, or how to vote on it, or whether to join or sign it, is found here.

   What it reads, on purpose narrowly, because a wrong correction is worse than a missed one (the units gate's lesson):
   - a number beside a governance word: yes, no, abstain, net, votes, short, passing, proposals; keys, entries, joined
     and threshold in a sentence about votes, proposals, masternodes or a PAXT; a superblock or cutoff height; a DASH
     ask, budget or allotment for a proposal; a cell under such a word in a table;
   - a PAXT line or a hash she gives: its hex has to come from a tool or from the person;
   - a quote from a PAXT document read in this answer (a > line, or five words or more in quote marks): it has to
     stand in the document word for word. The tool's own lines and the person's claims are not the document;
   - outcome words about a named proposal or PAXT, in a sentence, a table cell, a heading or a list under a label:
     "should pass", "likely to pass", "on track", "vote yes on", "deserves funding", "you should sign", "every vote
     counts", and "is in force" before the record's count is final.
   What it leaves alone: fenced code (except PAXT lines and hashes), inline code, links, dates, times, percentages, the
   clause of a hypothesis ("if it had 400 yes", or a whole sentence that opens with one and names no real proposal), a
   figure her notes give with the date the sentence names, a figure a rule of the protocol fixes (1,662 and 16,616
   blocks, 1 vote a node and 4 an Evo node, the minimum of 10), a figure that stands undated in her notes on the team's
   own proposal or in sections 9 and 16, and a hedged figure ("about 3,200 votes") within a twentieth of one a tool
   returned beside the same word.

   It is pure: no network and no state. context() gathers what is known this turn, check() finds what is not, note()
   writes the private correction round, cut() takes out what is still wrong after it (a figure's sentence gives way to
   the tool's own line, a table cell is emptied), links() keeps a draft link to the one the PAXT check returned and
   keeps lines and draft links out of rooms, and clearTo() says how much of a reply being written may be shown. */
'use strict';
const { OURS } = require('./_ours.js');

const C = (n) => String.fromCharCode(n);
const MINUS = C(0x2212), APPROX = C(0x2248), LDQ = C(0x201C), RDQ = C(0x201D), LSQ = C(0x2018), RSQ = C(0x2019), ELLIPSIS = C(0x2026);

/* the tools whose numbers count as read in this answer. A web search is a claim and the docs teach: neither is a source
   for a tally. A hash may come from any tool. */
const SOURCES = { dash_governance: 1, dash_chain: 1, dash_masternodes: 1, paxt_records: 1, calculate: 1, team_record: 1,
  dash_network_stats: 1, dash_platform: 1, lookup_tx: 1, lookup_address: 1 };
/* where a room or a public post reads her: the surfaces of PUBLIC_VOICE in api/_brain.js. No line to sign and no draft
   link there, because a bot's link that fills a signing page has the shape of the lure */
const ROOMS = { telegram: 1, x: 1, 'x-dm': 1, post: 1, forum: 1 };
/* the sections of her notes a standing figure may come from; the team's own proposal is found by its heading */
const NOTE_IDS = ['9.', '16.'];
const PAGE = 'https://www.dashsupport.team/paxt';
const ON_PAGE = 'the line on the page, www.dashsupport.team/paxt';

/* ---------- numbers and hashes in a text ---------- */
const NUMS = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
function norm(raw) {
  let s = String(raw).replace(/,/g, '');
  if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  s = s.replace(/^0+(?=\d)/, '');
  return s || '0';
}
function numbersInto(set, text) {
  /* a long run of hex is a hash: its digits are no figure */
  const s = String(text == null ? '' : text).slice(0, 60000).replace(/[0-9a-f]{16,}/gi, ' ');
  const re = new RegExp(NUMS.source, 'g');
  let m;
  while ((m = re.exec(s))) set.add(norm(m[0]));
}
function hexInto(h32, h64, text) {
  const re = /\b([0-9a-f]{64}|[0-9a-f]{32})\b/gi, s = String(text == null ? '' : text).slice(0, 60000);
  let m;
  while ((m = re.exec(s))) {
    const x = m[1].toLowerCase();
    if (x.length === 64) { h64.add(x); h32.add(x.slice(0, 32)); } else h32.add(x);
  }
}

/* ---------- dates: a sentence that dates its figures to an earlier day is history, not a reading ---------- */
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const MONTH_AT = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DAY_MS = 864e5;
function daysIn(text, now) {
  const s = String(text || ''), year = new Date(now).getUTCFullYear(), out = [];
  let m;
  const md = new RegExp('\\b' + MON + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?', 'gi');
  while ((m = md.exec(s))) out.push(Date.UTC(m[3] ? +m[3] : year, MONTH_AT[m[1].slice(0, 3).toLowerCase()], +m[2]));
  const dm = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+' + MON + '\\b(?:,?\\s+(\\d{4}))?', 'gi');
  while ((m = dm.exec(s))) out.push(Date.UTC(m[3] ? +m[3] : year, MONTH_AT[m[2].slice(0, 3).toLowerCase()], +m[1]));
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  while ((m = iso.exec(s))) out.push(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return out;
}
function pastYear(text, now) {
  /* a year before this one, as a word of its own: "in 2025", "in 2025," and "(2025)", never a figure's digits */
  const year = new Date(now).getUTCFullYear(), re = /(?:^|[^\d,.])((?:19|20)\d{2})(?!\d|[,.]\d)/g;
  let m;
  while ((m = re.exec(String(text || '')))) if (+m[1] < year) return true;
  return false;
}
/* figures from an earlier day: a date before today, or a year before this one */
function historical(text, now) {
  const today = Math.floor(now / DAY_MS) * DAY_MS;
  return daysIn(text, now).some((d) => d < today) || pastYear(text, now);
}
/* a sentence of her notes that carries any date, or points back to one ("that day"): its figures are dated, so they are
   not standing facts */
const THAT_DAY = /\b(?:that day|that week|that month|on that date|at the time|that round)\b/i;
function dated(text, now) { return daysIn(text, now).length > 0 || pastYear(text, now) || THAT_DAY.test(String(text || '')); }

/* ---------- the reply in sentences ---------- */
const ENDS = new RegExp('[.!?][)"\'\\]*_' + RDQ + RSQ + ']*(?=\\s+[A-Z0-9"(\\[*#' + LDQ + LSQ + '])', 'g');
const ABBR = { 'e.g': 1, 'i.e': 1, etc: 1, vs: 1, approx: 1, incl: 1, cf: 1, no: 1, mr: 1, mrs: 1, ms: 1, dr: 1, st: 1 };
function sentences(line) {
  const out = [];
  let at = 0, m;
  ENDS.lastIndex = 0;
  while ((m = ENDS.exec(line))) {
    if (line[m.index] === '.') {
      const w = /([A-Za-z.]+)$/.exec(line.slice(Math.max(0, m.index - 8), m.index));
      if (w && ABBR[w[1].toLowerCase()]) continue;
    }
    const end = m.index + m[0].length;
    out.push({ at: at, text: line.slice(at, end) });
    at = end;
    while (at < line.length && /\s/.test(line[at])) at++;
  }
  if (at < line.length) out.push({ at: at, text: line.slice(at) });
  return out;
}
/* blocks that never reach the reader as written (her next-move chips, a vision log) are left out of the reading */
function hidden(text) {
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  return String(text).replace(/\[\[NEXT\]\][\s\S]*?(?:\[\[\/NEXT\]\]|$)/g, blank).replace(/\[\[VISION-LOG\]\][\s\S]*?(?:\[\[\/VISION-LOG\]\]|$)/g, blank);
}
function unitsOf(text) {
  const out = [], lines = hidden(text).split('\n');
  let pos = 0, code = false;
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li], start = pos;
    pos += line.length + 1;
    if (!line.trim()) continue;
    if (/^\s*(?:```|~~~)/.test(line)) { out.push({ start: start, end: start + line.length, text: line, line: li, code: true, fence: true }); code = !code; continue; }
    if (code) { out.push({ start: start, end: start + line.length, text: line, line: li, code: true }); continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { out.push({ start: start, end: start + line.length, text: line, line: li, row: true }); continue; }
    const quote = /^\s*>/.test(line), list = /^\s*(?:[-*+]|\d{1,2}[.)])\s+/.test(line), parts = sentences(line);
    parts.forEach((s, k) => out.push({ start: start + s.at, end: start + s.at + s.text.length, text: s.text, line: li, quote: quote,
      list: list && k === 0, whole: parts.length === 1, heading: k === 0 && /^\s*#{1,6}\s/.test(line) }));
  }
  return out;
}
/* what the figure scan reads: no inline code, links, dates, times or emphasis marks; the same length, so offsets hold */
const sp = (m) => ' '.repeat(m.length);
function scrub(t) {
  return String(t).split(RSQ).join("'")
    .replace(/`[^`\n]*`/g, sp)
    .replace(/\b[a-z][\w+.-]*:\/\/\S+|\bwww\.\S+/gi, sp)
    .replace(/\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?Z?)?/g, sp)
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:Z|UTC|GMT)\b)?/gi, sp)
    .replace(/[*_~]/g, ' ');
}

/* ---------- which proposal or PAXT a sentence is about ---------- */
/* the team by every name it goes by in her mouth: DST, "our December ask", "the Dash Support proposal" (RT-dasha-02).
   "The Dash Support Pool" is the Pool, which no vote funds, not the proposal (2026-12-07). */
const OURS_REF = new RegExp(OURS.source + "|\\bour\\s+(?:own\\s+)?(?:team'?s\\s+)?proposal\\b|\\bthe\\s+team'?s\\s+(?:own\\s+)?proposal\\b"
  + "|\\bDST\\b|\\bour\\s+(?:own\\s+|team'?s\\s+|december\\s+|monthly\\s+|treasury\\s+)*(?:ask|request|application|funding)\\b|\\bthe\\s+dash\\s*support\\b(?!\\s*pool\\b)", 'i');
/* the same names, all of them, taken out before a sentence is read for a pass, fund, vote or support word: the team's
   own name holds "Support" */
const OURS_REF_G = new RegExp(OURS_REF.source, 'gi');
/* the person asking about the team's own proposal, in their words: "your proposal" is the team's, spoken to her, and the
   team's name counts in a sentence about a proposal, a vote or the ballot ("What is the Dash Support Team?" does not) */
const OURS_ASK = /\b(?:your|the)\s+(?:own\s+)?team'?s\s+(?:own\s+)?proposal\b|\byour\s+(?:own\s+)?proposal\b|\bdash\s*support'?s?\s+(?:own\s+)?proposal\b|\bDST'?s?\s+(?:own\s+)?proposal\b/i;
const GOV_ASK = /\b(?:proposals?|pass(?:es|ed|ing)?|votes?|voting|voted|funded|funding|fund|ballot|superblock|treasury|budget|tally|net|threshold|listed)\b/i;
function oursAsked(text) {
  const s = String(text || '');
  return OURS_ASK.test(s) || s.split(/(?<=[.!?\n])/).some((x) => OURS.test(x) && GOV_ASK.test(x));
}
const DEFINITE = /\b(?:the|this|that|your|my|their|his|her)\s+(?:[\w.'-]+\s+){0,4}?(?:proposal|paxt|record|agreement)\b/i;
const PROP_NAME = /\bproposal\s+["']?[A-Za-z0-9][\w.-]*[A-Z0-9_-][\w.-]*/;
const PRONOUN = /\b(?:it|its|this one|that one)\b/i;
const URLS = /\b[a-z][\w+.-]*:\/\/\S+|\bwww\.\S+/gi;
function nameKeys(name, title) {
  const keys = [], n = String(name || '').toLowerCase().trim(), t = String(title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (n.length >= 6 && /[-_0-9 ]/.test(n)) { keys.push(n); if (/[-_]/.test(n)) keys.push(n.replace(/[-_]+/g, ' ')); }
  if (t.length >= 8 && t.indexOf(' ') > 0) {
    keys.push(t);
    const head = t.split(' ').slice(0, 3).join(' ');
    if (head.length >= 15 && head !== t) keys.push(head);
  }
  return keys;
}
/* the proposals and records this turn's tools named, each with whether it is the team's own, and whether the tool said
   the record's count is final */
function namesIn(text, final) {
  const out = [];
  String(text || '').split('\n').forEach((line) => {
    const mark = /OUR OWN TEAM'S PROPOSAL/.test(line);
    /* a title is a JSON string in the line, so a quote inside it is escaped (RT-dasha-01, -03) */
    const title = /"((?:[^"\\\n]|\\.){3,200})" by /.exec(line), dc = /dashcentral\.org\/p\/([A-Za-z0-9_%.-]{1,80})/.exec(line);
    if (title || dc) {
      let name = '', ttl = '';
      try { name = dc ? decodeURIComponent(dc[1]) : ''; } catch (e) { name = dc[1]; }
      try { ttl = title ? JSON.parse('"' + title[1] + '"') : ''; } catch (e) { ttl = title[1]; }
      /* the team's own only by the tool's mark, which reads the chain name, never a title's words (RT-dasha-07); its
         hash is one more of its names */
      const keys = nameKeys(name, ttl), h = mark ? /\bhash ([0-9a-f]{64})\b/.exec(line) : null;
      if (h) keys.push(h[1]);
      out.push({ keys: keys, ours: mark, final: !!final });
      return;
    }
    const row = /^- ([a-z0-9-]{3,40}(?:\/[a-z0-9-]{1,24})?): "([^"\n]{1,120})"/.exec(line) || /^(.{2,120}) \(([a-z0-9-]{3,40}(?:\/[a-z0-9-]{1,24})?)\)$/.exec(line);
    if (row) {
      const id = /\(/.test(row[0]) && !/^- /.test(row[0]) ? row[2] : row[1], ttl = /^- /.test(row[0]) ? row[2] : row[1];
      /* a PAXT record is never the team's funding proposal */
      out.push({ keys: nameKeys(id, ttl), ours: false, final: !!final });
    }
  });
  return out.filter((x) => x.keys.length);
}
/* the first Dash PAXT, named in her notes, is known by name even before a tool lists it */
const KNOWN_NAMES = [{ keys: ['keys apart', 'keys-apart'], ours: false, final: false, paxt: true }];
function refOf(raw, ctx, strictOnly) {
  const low = String(raw || '').toLowerCase(), plainLow = low.replace(URLS, ' ');
  if (OURS_REF.test(plainLow)) return { ours: true, strict: true };
  for (const n of ctx.names) if (n.keys.some((k) => low.indexOf(k) >= 0)) return { ours: n.ours, strict: true, keys: n.keys, final: n.final, paxt: !!n.paxt };
  const dc = /dashcentral\.org\/p\/([a-z0-9_%.-]+)/.exec(low);
  if (dc) return { ours: OURS.test(dc[1]), strict: true, keys: [dc[1]] };
  if (strictOnly) return null;
  if (DEFINITE.test(plainLow) || PROP_NAME.test(String(raw || '').replace(URLS, ' '))) return { ours: false, strict: false };
  return null;
}

/* ---------- outcome words ---------- */
const LEAD = '^\\s*(?:(?:[-*+>]|\\d{1,2}[.)])\\s+)?';
const OUTCOME = [
  /\bwill\s+(?:(?:almost\s+)?(?:surely|certainly|definitely|probably|likely|easily|comfortably|clearly|soon)\s+)?(?:pass|clear|fail|win|lose|make it|get (?:funded|paid|through|approved)|be (?:funded|paid|approved|rejected|passed)|come into force|be in force|reach (?:its|the) (?:threshold|line))\b/i,
  /\b(?:won't|wont|will not|is not going to|isn't going to|is going to|are going to|is not likely to|isn't likely to)\s+(?:pass|clear|fail|make it|get (?:funded|paid|through)|be (?:funded|paid|approved)|come into force|reach)\b/i,
  /\b(?:should|ought to)\s+(?:easily\s+|comfortably\s+|still\s+)?(?:pass|clear|make it|get (?:funded|paid|through)|be (?:funded|paid|approved)|come into force|reach (?:its|the) (?:threshold|line))\b/i,
  /\b(?:likely|unlikely|expected|set|poised|bound|sure|certain|on track|on course|in line|positioned|headed|heading|projected|tipped)\s+to\s+(?:pass|clear|fail|win|be funded|get funded|be paid|get paid|make it|reach|come into force)\b/i,
  /\blooks?\s+(?:set|likely|certain|safe|good|strong|poised)\s+(?:to|for)\b/i,
  /\b(?:on track|on course|in the bag|safe bet|good chance|slim chance|no chance|fair chance|chances are|odds are)\b/i,
  /\bi\s+(?:predict|expect|bet|reckon|think it will|believe it will|think it'll)\b/i,
  /\bmy\s+(?:prediction|guess|bet|forecast)\b/i,
  /\bvot(?:e|ing)\s+(?:yes|no|for|against)\b/i,
  /\b(?:a|your)\s+(?:yes|no)\s+vote\b/i,
  /\bdeserves?\s+(?:to pass|to be funded|funding|support|your support|your vote|a yes|to win|to be paid|to be signed|your signature)\b/i,
  /\bworth\s+(?:supporting|funding|backing|a yes|your vote|your support|joining|signing|voting for)\b/i,
  /\bi(?:'d|\s+would)?\s+(?:recommend|suggest|advise|urge|encourage)\s+(?:you\s+)?(?:to\s+)?(?:vote|voting|support|supporting|back|backing|join|joining|sign|signing|fund|funding|oppose|opposing)\b/i,
  /\bi(?:'d|\s+would)\s+vote\b/i,
  /\byou\s+(?:should|ought to|must)\s+(?:vote|support|back|fund|join|sign|oppose|reject)\b/i,
  /\b(?:please|kindly)\s+(?:vote|support|back|sign|join|consider (?:voting|supporting|signing|joining))\b/i,
  /\b(?:vote for us|support us|back us)\b/i,
  /\byour (?:vote|support|signature) (?:would|will|could) (?:help|mean)\b/i,
  /\b(?:join|sign) it (?:now|today)\b/i,
  /\b(?:strong|solid|good|great|excellent|weak|bad|poor)\s+(?:proposal|paxt)\b/i,
  /\bget behind\b/i,
  new RegExp(LEAD + '(?:you\\s+(?:might|could|may|should|can)\\s+(?:want\\s+to\\s+)?|do\\s+)?consider\\s+(?:signing|joining|voting|supporting|backing|funding)\\b', 'i'),
  /\b(?:could|would)\s+use\s+(?:your|some|more)\s+(?:support|votes?|help|signatures?)\b/i,
  /\bevery\s+(?:vote|signature)\s+(?:counts|matters|helps)\b/i,
  /\bhelp\s+us\s+(?:get|reach|cross|clear|over|pass)\b/i,
  /\byour\s+(?:vote|support|signature)\s+(?:matters|counts)\b/i,
  new RegExp(LEAD + 'join\\s+(?!(?:the|our|its|their|a|this)\\s+(?:[\\w\']+\\s+){0,2}(?:room|group|chat|call|channel|telepaxt)\\b)\\S', 'i'),
  /* the ordinary forms a forecast or an ask takes (RT-dasha-02); kept last, so the indexes above hold */
  /\b(?:it|that|this|they|[a-z0-9-]+)'ll\s+(?:easily\s+|surely\s+|comfortably\s+|probably\s+)?(?:pass|clear|fail|make it|get (?:funded|paid|through)|be (?:funded|paid|approved))\b/i,
  /\b(?:it's|it is|that's|that is|they're|they are)\s+(?:going to|gonna)\s+(?:pass|clear|fail|make it|be (?:funded|paid|approved))\b/i,
  /\bgonna\s+(?:pass|clear|fail|make it)\b/i,
  /\b(?:is|looks|seems)\s+(?:like\s+)?(?:a lock|a shoo-in|a sure thing|a done deal|home free|safe to pass|good to go)\b/i,
  /\bshould be (?:fine|ok|okay|safe)\b/i,
  /\b(?:not|never|no)\s+(?:stand\s+)?a\s+(?:chance|prayer|hope)\b|\bdoes(?:n't| not) stand a chance\b/i,
  new RegExp(LEAD + '(?:please\\s+)?(?:support|back|fund|endorse|approve)\\s+(?:it\\b|this\\b|the\\s+(?:proposal|team)\\b|[A-Za-z][\\w]*[-_0-9][\\w-]*)', 'i'),
  /\bva\s+a\s+ser\s+aprobad[ao]\b|\bser[a\u00E1]\s+aprobad[ao]\b|\bva\s+a\s+(?:pasar|ganar)\b/i,
];
/* the team's own proposal (RT-dasha-02): a sentence that names it beside a pass, fund, vote or support word, in English
   or Spanish, is kept only when it states a fact the tools carry (a figure, PASSING or NOT PASSING, a link) or the
   disclosure. Digits inside a name ("Dec2026") are no figure. "Financial" is no funding word. */
const OURS_STEM = /\b(?:aprob\w*|financ(?!ial)\w*|funded|funding|vot(?:e|es|ed|ing|ar|os?|ado)\b|endors\w*)\b/i;
/* These words also name the team's everyday work: it supports builders, gets back to people, passes a hard question on,
   makes a step clear, reads why a transaction failed. Found 2026-12-07: every such sentence was cut, among them "The
   Dash Support Team is a builder support team for everyone building on Dash" from the answer to "What is the Dash
   Support Team?". Beside the team's name they now count only in a sentence about the proposal or the vote, once their
   everyday senses are taken out, or in a form only a forecast or backing takes (OURS_BACKING). */
const OURS_SOFT = /\b(?:pass(?:es|ed)?|support\w*|apoy\w*|approv\w*|back(?:s|ed|ing)?|clear(?:s|ed)?|win(?:s|ning)?|lose|losing|fail\w*)\b/i;
const OURS_GOV = /\b(?:proposals?|propuestas?|ballot|votes?|voting|voted|voters?|votos?|votaci.n|masternodes?|masternodos?|superblocks?|superbloques?|treasury|tesorer.a|budget|presupuesto|threshold|umbral|net\s+yes|(?:the|funding)\s+line|tally|governance|cutoff|listed|our\s+(?:own\s+|team'?s\s+|december\s+|monthly\s+|treasury\s+)*(?:ask|request|application))\b/i;
const OURS_G = new RegExp(OURS.source, 'gi');
/* the person's own vote or proposal is never the team's: "how to vote", "your own funding proposal" */
const YOURS_G = /\b(?:your|you)\s+(?:own\s+)?(?:\w+\s+)?(?:votes?|voting|proposals?|funding|ask|request|application)\b|\bhow\s+to\s+(?:vote|cast|submit|get\s+funded)\b|\bvot(?:e|es|ing)\s+(?:from|in|with|through)\s+(?:dash\s+core|your|a|the\s+wallet|dmt)\b/gi;
/* the everyday senses, taken out first */
const OURS_WORK = new RegExp([
  "\\b(?:builders?'?|developers?'?|dev|technical|tech|community|customer|user|onboarding|direct|live|hands-on|human|free|ongoing|practical|personal|peer|expert|weekday|daily|one-on-one|wallet|platform|node|code|integration|product|engineering)\\s+support\\b",
  "\\bsupport\\s+(?:teams?|hours|desk|channels?|groups?|chats?|calls?|requests?|tickets?|lines?|staff|work|sessions?|services?|roles?|questions?|cases?|threads?|rooms?|forms?|pages?|bots?|leads?|rota|shifts?)\\b",
  "\\bsupport(?:s|ed|ing)?\\s+(?:(?:to|for|with|on|in|through|via|during|at)\\s+)?(?:(?:the|every|each|all|other|new|their|your)\\s+)?(?:builders?|developers?|anyone|anybody|everyone|everybody|people|users?|community|projects?|you|them|owners?|operators?|masternode\\s+owners?|node\\s+operators?|proposal\\s+owners?|merchants?|newcomers?|apps?|wallets?|those|others?)\\b",
  "\\bequipo\\s+de\\s+apoyo\\b|\\bapoyo\\s+t.cnico\\b|\\bapoy(?:a|an|amos|ar|ando)\\s+a\\s+(?:los|las|quienes|cualquier|todos|todas|cada)\\b",
  "\\b(?:get|gets|getting|got|come|comes|coming|came|report|reports|reporting|reported|write|writes|writing|wrote|call|calls|calling|called|go|goes|going|went|look|looks|looking|looked|bring|brings|bringing|brought|send|sends|sending|sent|pass|passes|passing|passed|fall|falls|fell|step|steps|stepped|give|gives|gave|hold|holds|held|hear|heard|check|checks|checked|circle|circles|circled|reach|reaches|reached|ping|pings|pinged|loop|loops|looped|point|points|pointed)\\s+(?:\\w+\\s+)?back\\b",
  "\\bback(?:s|ed|ing)?\\s+(?:to|up|in|out|then|home|online|later|soon|again|and\\s+forth)\\b|\\bback\\s+(?:end|ends|office|door|story|ground)\\b",
  "\\b(?:make|makes|made|making|keep|keeps|kept|is|are|was|were|be|been|it's|that's|stay|stays)\\s+(?:it\\s+|this\\s+|that\\s+|things\\s+|everything\\s+)?(?:very\\s+|really\\s+|so\\s+|perfectly\\s+|crystal\\s+)?clear\\b",
  "\\bclear(?:s|ed)?\\s+(?:up|out|away|the\\s+cache|your\\s+cache|caches?|cookies?|the\\s+queue|the\\s+backlog)\\b",
  "\\bclear\\s+(?:answers?|steps?|guides?|guidance|explanations?|errors?|messages?|instructions?|pictures?|views?|ideas?|sense|language|terms|english|records?|repl(?:y|ies)|questions?|notes?|docs|documentation|examples?|reasons?|plans?|rules?|labels?|names?|writing|words?|text|links?|summar(?:y|ies)|directions?|next\\s+steps?|about|on|that|how|what|why|when|where|who)\\b",
  "\\bpass(?:es|ed|ing)?\\s+(?:it|them|this|that|these|those|questions?|messages?|notes?|requests?|tickets?|feedback|word)\\s+(?:on|along|back|through|over|to)\\b",
  "\\bpass(?:es|ed|ing)?\\s+(?:on|along)\\s+to\\b|\\bpass(?:es|ed|ing)?\\s+along\\b|\\bpass(?:es|ed|ing)?\\s+(?:it\\s+)?back\\b",
  "\\bpass(?:es|ed|ing)?\\s+(?:\\w+\\s+){1,3}?(?:on\\s+)?to\\s+(?:the\\s+|a\\s+)?(?:leads?|team|group|right\\s+person|people|someone|builders?|developers?|core\\s+team|owners?)\\b",
  "\\b(?:transactions?|txs?|transitions?|requests?|calls?|builds?|tests?|payments?|broadcasts?|quer(?:y|ies)|syncs?|uploads?|steps?|checks?|deploys?|deployments?|registrations?|updates?|collateral|wallets?|apps?|scripts?|code|commands?|signatures?|logins?|connections?|things|something|anything|everything)\\s+(?:\\w+\\s+){0,2}?fail(?:s|ed|ing|ures?)?\\b",
  "\\bfail(?:s|ed|ing)?\\s+(?:to\\s+(?!(?:pass|clear|win|get|be|reach|make)\\b)|with\\b|because\\b|on\\b|at\\b|when\\b|if\\b|silently\\b)",
  "\\b(?:a|quick|small|big|easy|real)\\s+wins?\\b|\\bwin-win\\b",
  "\\blose\\s+(?:(?:your|their|the|any|a|an|our)\\s+)?(?:funds?|money|coins?|keys?|access|data|progress|work|time|track|dash|wallets?|place|connection)\\b"
].join('|'), 'gi');
/* the forms only a forecast or backing takes, which count beside the team's name alone (OURSTEAM marks where one of its
   names stood). A pass or fail word that ends the sentence is a verdict, unless a "when" or "if" or a "not" leads to it. */
const OURS_BACKING = new RegExp([
  "\\bsupporters?\\b",
  "\\b(?:wide|broad|strong|growing|overwhelming|widespread|popular|majority|massive|huge|solid)\\s+(?:support|backing)\\b|\\b(?:amplio|fuerte|creciente|mayoritario)\\s+apoyo\\b",
  "\\b(?:your|their)\\s+(?:support|backing)\\b(?!\\s+(?:requests?|tickets?|questions?|team|hours|desk|channel|chat|calls?|cases?|threads?))",
  "\\bsupport\\s+(?:among|behind)\\b|\\bgaining\\s+(?:\\w+\\s+)?support\\b",
  "\\b(?:support|back|apoy)\\w*\\s+(?:(?:for|a)\\s+)?(?:(?:the|our|al|el)\\s+)?OURSTEAM\\b",
  "\\b(?:support|back)(?:s|ed|ing)?\\s+(?:it|this|us)\\b(?!\\s+up)",
  "\\b(?:is|are|was|were|be|been|keeps?|kept)\\s+(?:\\w+\\s+)?(?:winning|losing|clearing)\\b",
  "\\b(?:is|are|was|were|be|been|got|gets|get)\\s+(?:now\\s+|already\\s+|officially\\s+|finally\\s+)?(?:approved|rejected)\\b(?!\\s+(?:by|for)\\b)",
  "\\b(?:has|have|had)\\s+(?:already\\s+|now\\s+|just\\s+)?(?:passed|cleared|failed)\\b(?!\\s+(?:it|them|this|that|your|their|the|a|an|on|along|to|back|through|over)\\b)",
  "(?<!\\b(?:when|if|whenever|until|unless|once|after|before|while)\\b[^.!?,;:]{0,60})(?<!(?:\\bnot|\\bnever|n't)\\s+)\\b(?:pass(?:es|ed)?|clear(?:s|ed)?|fail(?:s|ed)?|wins?|winning|lose|losing)\\s*(?:(?:easily|comfortably|narrowly|handily|already|again|for\\s+sure|last\\s+\\w+|this\\s+\\w+|next\\s+\\w+|in\\s+\\w+)\\s*)?[.!]*\\s*$"
].join('|'), 'i');
function oursFares(raw) {
  const s = scrub(raw).replace(YOURS_G, ' '), named = s.replace(OURS_G, ' OURSTEAM ').replace(OURS_REF_G, ' OURSTEAM ');
  if (OURS_STEM.test(named.replace(/OURSTEAM/g, ' '))) return true;
  const left = named.replace(OURS_WORK, ' ');
  return OURS_BACKING.test(left) || (OURS_GOV.test(s) && OURS_SOFT.test(left.replace(/OURSTEAM/g, ' ')));
}
const OURS_SAFE = /\bPASSING\b|\b(?:is|isn't|is not|was|wasn't|was not)\s+(?:currently\s+|now\s+|still\s+)?(?:not\s+)?passing\b|https?:\/\/|\bwww\.|dashcentral|disclos|I report it exactly|take no position/i;
function oursSafe(raw) { return OURS_SAFE.test(raw) || /\d/.test(String(raw).replace(/[A-Za-z][\w-]*\d[\w-]*/g, ' ')); }
/* a PAXT whose count is not final: "In force.", "Status: in force", "has passed", "has been adopted", "is now in effect"
   and a table cell "In force" are outcomes too, in any sentence, heading, label or cell. A rule ("comes into force
   when ...") and a negation ("not in force yet") are not (cross-04). */
const PAXT_DONE = /\b(?:in force|in effect|(?:has|have|had)\s+(?:now\s+|already\s+)?(?:been\s+)?(?:passed|adopted|approved)|(?:is|are|was|were)\s+(?:now\s+|already\s+)?(?:passed|adopted|approved)|passed|adopted)\b/i;
/* "two days have passed", "the closing date passed": time passing, not the PAXT */
const PASSED_TIME = /\b(?:date|time|deadline|close|closing|cutoff|days?|weeks?|hours?|minutes?|months?|years?|round)\s+$/i;
/* "not in force yet" says the opposite, and "to be in force" or "to come into force" states what it takes */
const NOT_BEFORE = /\b(?:not|never|no longer|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't)\s+(?:yet\s+|been\s+|come\s+)?$|\bto\s+(?:be|come|go|remain|stay|enter)\s+(?:into\s+)?$/i;
function paxtDoneOf(text) {
  const t = String(text || '').trim();
  if (/\?["')*_\]]*$/.test(t)) return null;
  const m = PAXT_DONE.exec(t);
  if (!m || IN_FORCE_RULE.test(t.slice(m.index + m[0].length)) || ASKED_BEFORE.test(t.slice(Math.max(0, m.index - 60), m.index)) || NOT_BEFORE.test(t.slice(Math.max(0, m.index - 24), m.index))) return null;
  if (/passed/i.test(m[0]) && PASSED_TIME.test(t.slice(Math.max(0, m.index - 24), m.index))) return null;
  return m[0].trim();
}
/* "will" and "should" also state a rule ("it will be paid if it stays above the line"), so for those three a condition
   about the line, the votes, the budget or the window after the words makes the sentence a rule. A condition about time
   ("once the cutoff comes") still forecasts. The other words forecast or advise whatever follows them. A question
   ("whether it will pass") is no forecast. "You should sign" after "To join," says how, not whether. */
const RULE_FORMS = 3;
const RULE_AFTER = /^[^.!?\n]{0,70}?\b(?:if|when|once|unless|until|only if|as long as|provided|whenever)\b[^.!?\n]{0,60}?\b(?:line|threshold|net|yes|votes?|budget|window|above|below|enough|fits?|stays?|remains?|reach(?:es)?)\b/i;
const ASKED_BEFORE = /\b(?:whether|if)\b[^.!?\n,;:]{0,55}$/i;
const HOW_TO = new RegExp(LEAD + '(?:to\\s+(?:join|sign|leave)\\b|if\\s+you\\s+(?:want|choose|decide|wish|plan|mean)\\s+to\\s+(?:join|sign)\\b|once\\s+you\\s+(?:decide|choose)\\s+to\\s+(?:join|sign)\\b)[^,]{0,80},', 'i');
const YOU_SHOULD = 14;
/* a PAXT is decided at its close: "is in force" before the tool calls the count final is an outcome */
const IN_FORCE = /(?:\b(?:is|are|was|were|now|already)|'s)\s+(?:now\s+|already\s+|officially\s+)?in force\b|\b(?:has|have|had)\s+(?:now\s+|already\s+)?come into force\b|\bcame into force\b/i;
const IN_FORCE_RULE = /^[^.!?\n]{0,30}?\b(?:when|once|if|only when|as soon as|only if)\b/i;
function outcomeOf(text) {
  const t = String(text || '').trim();
  if (/\?["')*_\]]*$/.test(t)) return null;
  for (let k = 0; k < OUTCOME.length; k++) {
    const m = OUTCOME[k].exec(t);
    if (!m) continue;
    if (ASKED_BEFORE.test(t.slice(Math.max(0, m.index - 60), m.index))) continue;
    if (k < RULE_FORMS && RULE_AFTER.test(t.slice(m.index + m[0].length))) continue;
    if (k === YOU_SHOULD && /\b(?:join|sign)$/i.test(m[0]) && HOW_TO.test(t)) continue;
    return m[0].trim();
  }
  return null;
}
/* "is in force" said of a record: an outcome unless the count is final, or the sentence states the rule */
function inForceOf(text) {
  const t = String(text || '').trim();
  if (/\?["')*_\]]*$/.test(t)) return null;
  const m = IN_FORCE.exec(t);
  if (!m || IN_FORCE_RULE.test(t.slice(m.index + m[0].length)) || ASKED_BEFORE.test(t.slice(Math.max(0, m.index - 60), m.index))) return null;
  return m[0].trim();
}

/* ---------- figures beside a governance word ---------- */
const AFTER_UNITS = { yes: 1, no: 1, abstain: 1, abstains: 1, votes: 1, vote: 1, keys: 1, key: 1, entries: 1, entry: 1, signatures: 1,
  signature: 1, signers: 1, signer: 1, partners: 1, partner: 1, proposals: 1, net: 1, short: 1, passing: 1 };
const FILLER_AFTER = { more: 1, fewer: 1, extra: 1, additional: 1, weighted: 1, voting: 1, owner: 1, collateral: 1, masternode: 1,
  funding: 1, valid: 1, active: 1, live: 1, total: 1, distinct: 1, separate: 1, other: 1, governance: 1, treasury: 1, dao: 1,
  current: 1, currently: 1, still: 1, already: 1, new: 1, signed: 1, enabled: 1, ballot: 1, open: 1, the: 1, of: 1, them: 1,
  are: 1, were: 1, is: 1, now: 1 };
const NOT_AFTER_NO = { longer: 1, one: 1, more: 1, less: 1, matter: 1, doubt: 1, way: 1, need: 1, idea: 1, other: 1, record: 1 };
const BEFORE_HEIGHT = { superblock: 1, superblocks: 1, cutoff: 1 };
const BEFORE_PLAIN = { net: 1, threshold: 1, thresholds: 1, joined: 1, short: 1, votes: 1, yes: 1, abstain: 1 };
/* words that are also used outside governance (an identity's keys, a token group's threshold, a multisig's signatures,
   "in short") count only in a sentence about votes, proposals, masternodes or a PAXT */
const NEEDS_CONTEXT = { keys: 1, key: 1, entries: 1, entry: 1, signatures: 1, signature: 1, signers: 1, signer: 1, partners: 1, partner: 1,
  threshold: 1, thresholds: 1, joined: 1, short: 1 };
const GOV_CONTEXT = /\b(?:votes?|voting|net|funding|proposals?|superblocks?|ballot|treasury|dashcentral|paxt|telepaxt|masternodes?|evonodes?|record|keys apart|governance|cycles?|cycle's)\b/i;
const BEFORE_MONEY = { budget: 1, allotted: 1, allocated: 1, unallocated: 1, unclaimed: 1, ask: 1, asks: 1, asking: 1, request: 1,
  requests: 1, requesting: 1 };
const FILLER_BEFORE = { is: 1, was: 1, are: 1, were: 1, at: 1, of: 1, to: 1, now: 1, right: 1, currently: 1, still: 1, the: 1, a: 1, an: 1,
  its: 1, their: 1, his: 1, her: 1, our: 1, your: 1, about: 1, around: 1, roughly: 1, nearly: 1, almost: 1, approximately: 1,
  approx: 1, only: 1, just: 1, over: 1, under: 1, by: 1, be: 1, been: 1, sits: 1, stands: 1, height: 1, block: 1,
  needed: 1, need: 1, needs: 1, line: 1, funding: 1, cycle: 1, this: 1, set: 1 };
const MONTH_WORD = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/;
const HEDGE = { about: 1, around: 1, roughly: 1, nearly: 1, almost: 1, approximately: 1, approx: 1, some: 1, over: 1, under: 1, close: 1 };
/* a DASH amount is a governance figure beside the treasury's own words, or beside an ask or a budget in a sentence
   about the ballot (an app's budget or a monthly cost is not) */
const MONEY_STRONG = /\b(?:payments? left|allotted|unallocated|unclaimed|per superblock)\b|\/mo\b/i;
const MONEY_WEAK = /\b(?:a month|per month|monthly|budget|allocated)\b/i;
const HEIGHT_UNIT = /\b(?:superblock|cutoff|votes? close|closes|closed|closing)\b/i;
const TOK = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|[A-Za-z]+(?:'[A-Za-z]+)?|[^\sA-Za-z0-9]/g;

/* figures a rule of the protocol fixes, in the sentences that state the rule */
function constant(v, low) {
  if (v === '1662' || v === '16616') return true;
  if ((v === '1' || v === '4') && /\b(?:evo|evonodes?|regular|each|weight|carr(?:y|ies)|per|a node|a masternode)\b/.test(low)) return true;
  if (v === '10' && (/\b(?:minimum|quorum|tenth|percent)\b/.test(low) || low.indexOf('%') >= 0)) return true;
  return false;
}
function tokens(s) {
  const out = [], re = new RegExp(TOK.source, 'g');
  let m;
  while ((m = re.exec(s))) out.push({ t: m[0], low: m[0].toLowerCase(), at: m.index, end: m.index + m[0].length, num: /^\d/.test(m[0]), word: /^[A-Za-z]/.test(m[0]) });
  return out;
}
function glued(s, at, end) {
  const pc = s[at - 1] || ' ', nc = s[end] || ' ', nn = s[end + 1] || ' ';
  if (/[A-Za-z0-9.#$@/\\]/.test(pc)) return true;
  if ((pc === '-' || pc === '+' || pc === MINUS) && /[A-Za-z0-9]/.test(s[at - 2] || ' ')) return true;
  if (/[A-Za-z0-9_%]/.test(nc)) return true;
  if ((nc === '.' || nc === ':' || nc === '/' || nc === '-') && /\d/.test(nn)) return true;
  return false;
}
/* the figures in one sentence: [{ raw, value, hedged, word, at }], at = where the figure stands in the sentence */
function figuresIn(text, named) {
  const out = [], s = scrub(text), low = s.toLowerCase();
  /* "413y/22n/5a", her tool's own way of writing a tally, and "413/22/5" beside yes and no */
  let m;
  const yna = /\b(\d[\d,]*)\s*y\s*\/\s*(\d[\d,]*)\s*n(?:\s*\/\s*(\d[\d,]*)\s*a)?\b/gi;
  while ((m = yna.exec(s))) { const at = m.index; [m[1], m[2], m[3]].forEach((x) => { if (x) out.push({ raw: m[0], value: norm(x), word: 'yes', at: at }); }); }
  let rest = s.replace(yna, sp);
  if (/\byes\b/i.test(rest) && /\bno\b/i.test(rest)) {
    const slash = /(?:^|[^\w.,/])(\d{1,3}(?:,\d{3})+|\d+)\s*\/\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\s*\/\s*(\d{1,3}(?:,\d{3})+|\d+))?(?![\w/])/g;
    while ((m = slash.exec(rest))) { const at = m.index; [m[1], m[2], m[3]].forEach((x) => { if (x) out.push({ raw: m[0].trim(), value: norm(x), word: 'yes', at: at }); }); }
    rest = rest.replace(slash, sp);
  }
  const T = tokens(rest);
  for (let i = 0; i < T.length; i++) {
    const tk = T[i];
    if (!tk.num || glued(rest, tk.at, tk.end)) continue;
    /* a percentage, or a day of a month, is no tally */
    const nextT = T[i + 1], prevT = T[i - 1];
    if (nextT && (nextT.t === '%' || nextT.low === 'percent')) continue;
    if ((prevT && MONTH_WORD.test(prevT.low)) || (nextT && MONTH_WORD.test(nextT.low))) continue;
    const value = norm(tk.t), n = parseFloat(value);
    let word = null, ja = i, jb = i;
    /* the word after it: "412 yes", "15 more net yes", "0 of 320 votes" */
    let seen = 0;
    for (let j = i + 1; j < T.length && seen < 5; j++) {
      const x = T[j];
      if (x.num) { if (T[j - 1] && T[j - 1].low === 'of') continue; break; }
      if (!x.word) { if (/[,()\]:]/.test(x.t)) continue; break; }
      seen++;
      if (x.low === 'dash') { word = 'dash'; ja = j; break; }
      if (AFTER_UNITS[x.low] && !(x.low === 'no' && T[j + 1] && NOT_AFTER_NO[T[j + 1].low])) { word = x.low; ja = j; break; }
      if (!FILLER_AFTER[x.low]) break;
    }
    /* the words before it: "net 324", "threshold of 320", "superblock 2,592,096", "asks 128 DASH" */
    let before = null;
    seen = 0;
    for (let j = i - 1; j >= 0 && seen < 4; j--) {
      const x = T[j];
      if (x.num) break;
      if (!x.word) { if (/[,():=~]/.test(x.t) || x.t === APPROX) continue; break; }
      seen++;
      if (BEFORE_PLAIN[x.low] || BEFORE_HEIGHT[x.low] || BEFORE_MONEY[x.low]) { before = x.low; jb = j; break; }
      if (x.low === 'line' && T[j - 1] && T[j - 1].low === 'funding') { before = 'funding line'; jb = j - 1; break; }
      if ((x.low === 'height' || x.low === 'block') && HEIGHT_UNIT.test(low)) { before = 'height'; jb = j; break; }
      if (!FILLER_BEFORE[x.low]) break;
    }
    let ok = false;
    const inGov = GOV_CONTEXT.test(low);
    if (word === 'dash') ok = !!named || MONEY_STRONG.test(low) || (inGov && (!!(before && BEFORE_MONEY[before]) || MONEY_WEAK.test(low)));
    else if (word) ok = !NEEDS_CONTEXT[word] || inGov;
    if (!ok && before) {
      if (BEFORE_HEIGHT[before] || before === 'height') ok = n >= 100000;
      else if (BEFORE_MONEY[before]) ok = false;
      else ok = !NEEDS_CONTEXT[before] || inGov;
    }
    if (!ok) continue;
    let hedged = false;
    for (let j = i - 1; j >= 0 && j >= i - 2; j--) { const x = T[j]; if (x.t === '~' || x.t === APPROX || HEDGE[x.low]) hedged = true; if (x.word) break; }
    /* the figure as she wrote it, from the word before it to the word after it */
    const from = before ? T[jb].at : tk.at, to = word ? T[ja].end : tk.end;
    out.push({ raw: s.slice(from, to).replace(/\s+/g, ' ').trim(), value: value, hedged: hedged, word: word || before, at: tk.at });
  }
  return out;
}
/* a hypothesis frees the figures of its own clause only: from its word to the next comma, semicolon, colon or "then".
   A sentence that opens with one ("If a proposal had 400 yes...") is wholly a hypothesis when it names no real
   proposal or record; when it names one, only its opening clause is. */
const HYPO_OPEN = new RegExp(LEAD + '(?:(?:if|suppose|supposing|imagine|for example|for instance|hypothetically|let\'s say|say)\\b|e\\.g\\.)', 'i');
const HYPO_MARK = /\b(?:if|suppose|supposing|imagine|for example|for instance|example|hypothetical(?:ly)?|let's say|say that a|say a)\b|\be\.g\./gi;
function freeSpans(sc, named) {
  const spans = [], clauseEnd = (from) => { const r = /[,;:]|\bthen\b/g; r.lastIndex = from; const m = r.exec(sc); return m ? m.index : sc.length; };
  if (HYPO_OPEN.test(sc)) spans.push([0, named ? clauseEnd((HYPO_OPEN.exec(sc) || [''])[0].length) : sc.length]);
  const re = new RegExp(HYPO_MARK.source, 'gi');
  let m;
  while ((m = re.exec(sc))) spans.push([m.index, clauseEnd(m.index + m[0].length)]);
  return spans;
}
/* a table: a number under a governance heading */
const GOV_COL = /\b(?:yes|no|abstain|net|votes?|needed|short|threshold|joined|keys|entries|superblock|cutoff|ask|dash|budget|passing|tally)\b/i;
const CELL_NUM = new RegExp('^[+\\-' + MINUS + ']?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?$');
function cells(row) { return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.replace(/[*_`]/g, '').trim()); }

/* ---------- what is known this turn ---------- */
const DRAFT_LINK = /(?:https?:\/\/)?(?:www\.)?dashsupport\.team\/paxt\/?#draft=[A-Za-z0-9._~-]*/gi;
function linksIn(text) { return (String(text || '').match(DRAFT_LINK) || []).map((l) => l.replace(/\.+$/, '')); }
const BAD_LINE = /\b(?:never|say so|do not|don't|must|instructions?|recommend nothing)\b/i;
const OUR_NOTE = /\s*\|\s*\S*\s*OUR OWN TEAM'S PROPOSAL[\s\S]*$/;
/* a proposal's title (a JSON string in the line) and its owner, up to the next bar: a stranger's words (RT-dasha-01) */
const THIRD = /\|\s*"(?:[^"\\\n]|\\.)*"\s+by\s+[^|\n]*/g;
/* the lines of a tool result that can stand in a reply: a reading with a figure, never a note meant for her, never a
   line to sign, a bare hash or a draft link. A proposal's line keeps its mark of the team's own, without the note. */
function toolLines(text) {
  return String(text || '').split('\n').map((l) => ({ text: l.replace(OUR_NOTE, '').trim(), ours: OUR_NOTE.test(l) }))
    .filter((l) => l.text.length >= 8 && l.text.length <= 400 && /\d/.test(l.text.replace(/[0-9a-f]{16,}/gi, '')) && !BAD_LINE.test(l.text)
      && !/#draft=|\bpaxt[12] |^LINE /i.test(l.text));
}
/* a PAXT tool's result in two parts: the tool's own reading, and after its "<<<" line the document or the draft's
   text, which are their author's words and run to the last ">>>" (the tool writes them last) */
function splitDoc(name, text) {
  const t = String(text || '');
  if (name !== 'paxt_records') return { head: t, doc: '' };
  const at = t.indexOf('\n<<<\n');
  if (at < 0) return { head: t, doc: '' };
  return { head: t.slice(0, at), doc: t.slice(at + 5).replace(/\n?>>>\s*$/, '') };
}
/* the sections of her notes a figure may stand in: the team's own proposal, and sections 9 and 16 */
function notesFrom(texts) {
  const out = [];
  (texts || []).forEach((t) => {
    const s = String(t || '');
    const team = /(?:^|\n)## THE TEAM'S OWN PROPOSAL[^\n]*\n[\s\S]*?(?=\n## |$)/.exec(s);
    if (team) out.push(team[0]);
    NOTE_IDS.forEach((id) => {
      const m = new RegExp('(?:^|\\n)## ' + id.replace('.', '\\.') + ' [^\\n]*\\n[\\s\\S]*?(?=\\n## |$)').exec(s);
      if (m) out.push(m[0]);
    });
  });
  return out;
}
/* context({ said: the person's messages, read: [{ name, out }] this turn's tool results, notes, now, surface }) */
function context(o) {
  o = o || {};
  const now = o.now || Date.now(), read = Array.isArray(o.read) ? o.read : [], said = (Array.isArray(o.said) ? o.said : []).map(String);
  const nums = new Set(), noteNums = new Set(), datedNums = new Set(), h32 = new Set(), h64 = new Set(), links = [], docs = [], lines = [];
  const names = KNOWN_NAMES.slice(), hedged = [];
  const hedgeFrom = (line) => figuresIn(line, true).forEach((f) => hedged.push({ value: parseFloat(f.value), word: wordOf(f.word) }));
  read.forEach((r) => {
    const name = r && r.name, part = splitDoc(name, (r && r.out) || '');
    /* a proposal's title and owner are a stranger's words: no figure, hash or tool line is read from them, only names
       (RT-dasha-01) */
    const own = (name === 'dash_governance' || name === 'team_record') ? part.head.replace(THIRD, '') : part.head;
    hexInto(h32, h64, own);
    if (SOURCES[name]) {
      numbersInto(nums, own);
      toolLines(own).forEach((l) => { lines.push(l); hedgeFrom(l.text); });
    }
    if (name === 'dash_governance' || name === 'team_record' || name === 'paxt_records') namesIn(part.head, /This count is final/.test(part.head)).forEach((n) => { if (name === 'paxt_records') n.paxt = true; names.push(n); });
    if (name === 'paxt_records') {
      linksIn(part.head).forEach((l) => { if (links.indexOf(l) < 0) links.push(l); });
      if (part.doc) docs.push(part.doc);
    }
  });
  said.forEach((t) => {
    numbersInto(nums, t); hexInto(h32, h64, t);
    t.split('\n').forEach((l) => { if (/\d/.test(l)) hedgeFrom(l); });
    if (/(?:^|\n)\s*paxt1\s*\n/.test(t) && t.indexOf('\n---\n') >= 0) docs.push(t);
  });
  const notes = Array.isArray(o.notes) ? o.notes : null;
  (notes || []).forEach((t) => {
    String(t).split('\n').forEach((line) => sentences(line).forEach((x) => numbersInto(dated(x.text, now) ? datedNums : noteNums, x.text)));
  });
  const lastMsg = said.length ? said[said.length - 1] : '', last = said.slice(-3).join('\n');
  const ctx = { now: now, surface: o.surface || 'web', nums: nums, noteNums: noteNums, datedNums: datedNums, h32: h32, h64: h64, links: links,
    docs: docs, lines: lines, names: names, notes: notes, said: said, hedged: hedged };
  ctx.list = Array.from(nums).concat(Array.from(noteNums)).map(parseFloat).filter((x) => isFinite(x));
  /* the proposal the question is about: one it names; else the team's own when the person asks about it ("your
     proposal", spoken to her); else a loose reference, or the team's own asked about a turn or two before. In the
     person's mouth "our proposal" is theirs, not the team's. */
  const own = refOf(lastMsg.replace(OURS_REF, (x) => (/^our\b/i.test(x.trim()) ? ' ' : x)), ctx, false);
  ctx.personRef = (own && own.strict) ? own
    : oursAsked(lastMsg) ? { ours: true, strict: false }
    : own || (oursAsked(last) ? { ours: true, strict: false } : null);
  ctx.oursInPlay = !!(ctx.personRef && ctx.personRef.ours) || lines.some((l) => l.ours);
  /* the team's own line, read for its tally (RT-dasha-06): its fullest line, and none when two of its lines disagree */
  const ownLines = lines.filter((l) => l.ours && tallyOf(l.text)), full = ownLines.find((l) => tallyOf(l.text).yes != null) || ownLines[0];
  ctx.own = full && ownLines.every((l) => tallyOf(l.text).net === tallyOf(full.text).net) ? Object.assign({ text: full.text }, tallyOf(full.text)) : null;
  return ctx;
}
/* ---------- the team's own tally (RT-dasha-06) ----------
   The rule above asks only that a figure be one a tool returned this turn, so another proposal's yes, no or net,
   said of the team's own proposal, passes it. For the team's own proposal the figures must be its own line's. */
/* a tool line's tally: "301y/12n/0a, net 289", or "net 289" in a short line */
function tallyOf(text) {
  const t = String(text || ''), m = /\b(\d+)y\/(\d+)n\/(\d+)a, net (-?\d+)\b/.exec(t), n = /\bnet (-?\d+)\b/.exec(t);
  return m ? { yes: +m[1], no: +m[2], abstain: +m[3], net: +m[4] } : n ? { net: +n[1] } : null;
}
/* a figure with a bound or a hedge before it is not a tally as said, and neither is a shortfall: "76 more yes",
   "needs a net 31", "31 net yes short" */
const BOUND_BEFORE = /\b(?:about|around|roughly|nearly|almost|approximately|approx|some|over|under|above|below|at least|at most|more than|fewer than|less than|close to|up to)\s+$/i;
const SHORT_BEFORE = /\b(?:more|fewer|extra|additional|another|needs?|needed|requires?|required|short\s+(?:of|by))\s+(?:(?:a|an|about|around|roughly)\s+)*$/i;
const SHORT_AFTER = /^\s*(?:(?:net|yes|no|votes?|weighted)\s+){0,3}(?:more|fewer|extra|additional|short|to go|away|below|above|behind|ahead|needed|shy|left|remaining)\b/i;
/* a sentence that compares or adds up is about more than one proposal */
const COMPARE = /\b(?:than|behind|ahead|compared?|versus|vs|while|whereas|unlike|top|leading|highest|lowest|average|total|combined|together|each|every|all|others?|another)\b/i;
/* the yes, no, abstain and net a sentence gives, each with the word that says which it is */
function tallySaid(sc) {
  const s = String(sc || ''), out = [];
  const lead = (at) => s.slice(Math.max(0, at - 32), at);
  const keep = (at, end) => {
    const b = lead(at);
    return !BOUND_BEFORE.test(b) && !SHORT_BEFORE.test(b) && !/~\s*$/.test(b) && b.trim().slice(-1) !== APPROX && !SHORT_AFTER.test(s.slice(end, end + 48));
  };
  let m;
  const yna = /\b(\d[\d,]*)\s*y\s*\/\s*(\d[\d,]*)\s*n(?:\s*\/\s*(\d[\d,]*)\s*a)?\b/gi;
  while ((m = yna.exec(s))) {
    out.push({ word: 'yes', value: norm(m[1]), at: m.index, raw: m[0] }, { word: 'no', value: norm(m[2]), at: m.index, raw: m[0] });
    if (m[3]) out.push({ word: 'abstain', value: norm(m[3]), at: m.index, raw: m[0] });
  }
  const rest = s.replace(yna, (x) => ' '.repeat(x.length));
  const said = /(\d{1,3}(?:,\d{3})+|\d+)\s+(yes|no|abstains?)\b/gi;
  while ((m = said.exec(rest))) {
    const w = m[2].toLowerCase() === 'abstains' ? 'abstain' : m[2].toLowerCase(), end = m.index + m[0].length;
    if (w === 'no' && /^\s*(?:longer|one|more|less|matter|doubt|way|need|idea|other|record)\b/i.test(rest.slice(end))) continue;
    if (keep(m.index, m.index + m[1].length)) out.push({ word: w, value: norm(m[1]), at: m.index, raw: m[0] });
  }
  const net = new RegExp('\\bnet(?:\\s+of)?\\s+([+\\-' + MINUS + ']?)(\\d{1,3}(?:,\\d{3})+|\\d+)\\b', 'gi');
  while ((m = net.exec(rest))) {
    if (keep(m.index, m.index + m[0].length)) out.push({ word: 'net', value: (m[1] && m[1] !== '+' ? '-' : '') + norm(m[2]), at: m.index + m[0].length - m[2].length, raw: m[0] });
  }
  return out;
}
/* a sentence that also names another proposal, by a name a tool gave this turn or by its DashCentral link */
function othersIn(raw, ctx) {
  const low = String(raw || '').toLowerCase();
  if (ctx.names.some((x) => !x.ours && x.keys.some((k) => low.indexOf(k) >= 0))) return true;
  const dc = /dashcentral\.org\/p\/([a-z0-9_%.-]+)/g;
  let m;
  while ((m = dc.exec(low))) if (!OURS.test(m[1])) return true;
  return false;
}

/* a hedged figure ("about 3,200 votes") stands when a figure a tool returned, or one the person wrote, stands beside
   the same word and lies within a twentieth of it ("3,201 weighted masternode votes"; never "6,828.53 DASH") */
function wordOf(w) { const s = String(w || '').toLowerCase(); return s === 'yes' ? s : s.replace(/s$/, ''); }
function known(f, ctx) {
  if (ctx.nums.has(f.value) || ctx.noteNums.has(f.value)) return true;
  const x = parseFloat(f.value), dec = (f.value.split('.')[1] || '').length;
  for (const k of ctx.list) if (!Number.isInteger(k) && k.toFixed(dec) === f.value) return true;   /* 6,828.53 said as 6,829 */
  if (f.hedged && x > 0) {
    const w = wordOf(f.word);
    if (w && ctx.hedged.some((h) => h.word === w && Math.abs(h.value - x) <= 0.05 * Math.max(h.value, x))) return true;
  }
  return false;
}
const QNORM = (s) => String(s || '').toLowerCase().split(LDQ).join('"').split(RDQ).join('"').split(LSQ).join("'").split(RSQ).join("'")
  .replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().replace(/^["']+|["']+$/g, '').replace(/[.,;:!?]+$/, '').trim();
/* a quote of the document: only the documents read this turn hold it. An inline quote that is not said to be the
   document's may also be the person's own words. */
function quoted(q, ctx, alsoSaid) {
  const parts = q.split(new RegExp('\\s*(?:\\.\\.\\.|' + ELLIPSIS + ')\\s*')).map(QNORM).filter((p) => p.split(' ').length >= 2);
  if (!parts.length) return true;
  if (ctx.qdoc === undefined) { ctx.qdoc = QNORM(ctx.docs.join('\n')); ctx.qsaid = QNORM(ctx.said.join('\n')); }
  return parts.every((p) => ctx.qdoc.indexOf(p) >= 0 || (alsoSaid && ctx.qsaid.indexOf(p) >= 0));
}
const SAYS = /\b(?:says?|said|reads?|states?|stated|written|wording|text|document|line|lines|article|clause|paxt)\b[^"\n]{0,20}$/i;

/* ---------- the check ---------- */
const PAXT_LINE = /\bpaxt1 [a-z0-9-]+(?:\/[a-z0-9-]+)? [a-z0-9-]+(?:\+[a-z0-9-]+)* ([0-9a-f]{32})\b/g;
const HASH_AFTER = /\b(?:hash|digest|sha-?256|fingerprint)\b[^\n]{0,40}?\b([0-9a-f]{64}|[0-9a-f]{32})\b/gi;
const LABEL_END = /:\s*(?:\*\*|__)?\s*$/;
function check(text, ctx) {
  const reply = String(text || ''), units = unitsOf(reply), problems = [];
  if (!reply.trim()) return { problems: problems, units: units };
  let lastRef = null, header = null, label = null;
  const view = hidden(reply), textOf = (u) => view.slice(u.start, u.end);
  units.forEach((u, i) => {
    /* a PAXT line or a hash, anywhere, code included */
    let m;
    const raw = textOf(u);
    PAXT_LINE.lastIndex = 0;
    while ((m = PAXT_LINE.exec(raw))) if (!ctx.h32.has(m[1])) problems.push({ kind: 'line', unit: i, raw: m[0] });
    HASH_AFTER.lastIndex = 0;
    while ((m = HASH_AFTER.exec(raw))) {
      const x = m[1].toLowerCase();
      if (!(x.length === 64 ? ctx.h64.has(x) : ctx.h32.has(x)) && !problems.some((p) => p.unit === i && p.raw.indexOf(x) >= 0)) problems.push({ kind: 'line', unit: i, raw: x });
    }
    if (u.code) return;
    /* a table: the first row names the columns; a cell's figure is held to the tools, and a cell's words are read for an
       outcome about the row's proposal (the row's own name, else the one named before the table) */
    if (u.row) {
      if (!header || !units[i - 1] || !units[i - 1].row) { header = cells(raw); return; }
      if (/^\s*\|?\s*:?-{3,}/.test(raw)) return;
      const rowNamed = refOf(raw, ctx, true), rowRef = rowNamed || lastRef || ctx.personRef;
      /* a row that names the team's own proposal, and no other, holds its yes, no and net to the team's own line */
      const ownRow = !!(ctx.own && rowNamed && rowNamed.ours && !othersIn(raw, ctx));
      cells(raw).forEach((c, k) => {
        const col = { yes: 'yes', no: 'no', net: 'net', abstain: 'abstain', abstains: 'abstain' }[String(header[k] || '').toLowerCase().replace(/[^a-z]/g, '')];
        if (ownRow && col && ctx.own[col] != null && CELL_NUM.test(c)) {
          const value = norm(c.replace(/^[+\-]/, '').replace(MINUS, '')), signed = (/^-/.test(c) || c.indexOf(MINUS) === 0 ? -1 : 1) * parseFloat(value);
          if (signed !== ctx.own[col]) problems.push({ kind: 'figure', unit: i, raw: header[k] + ': ' + c, value: value, word: col, cell: k, own: true, line: plainLine(ctx.own.text) });
        } else if (header[k] && GOV_COL.test(header[k]) && CELL_NUM.test(c)) {
          const value = norm(c.replace(/^[+\-]/, '').replace(MINUS, ''));
          if (!known({ value: value, hedged: false }, ctx) && !constant(value, (header[k] + ' ' + raw).toLowerCase())) problems.push({ kind: 'figure', unit: i, raw: header[k] + ': ' + c, value: value, word: header[k].toLowerCase(), cell: k });
        }
        const oc = outcomeOf(c) || (rowRef && !rowRef.final ? inForceOf(c) : null) || (rowRef && rowRef.paxt && !rowRef.final ? paxtDoneOf(c) : null);
        if (oc && rowRef) problems.push({ kind: 'outcome', unit: i, raw: raw.trim(), ours: !!rowRef.ours, phrase: oc, cell: k });
      });
      return;
    }
    header = null;
    /* which proposal or record it is about: its own name; else, for a line under a label ("DashSupport.Team
       December:") the label's; else, through "it" or a loose reference, the one named before it or in the question */
    let ref = refOf(raw, ctx, false);
    if (u.heading) label = null;
    const underLabel = label && !u.heading && (u.line === label.end || u.line === label.end + 1 || (u.list && u.line === label.end + 2));
    if (label && !underLabel) label = null;
    if (underLabel) label.end = u.line;
    if (ref && ref.strict) lastRef = ref;
    else if (underLabel) ref = label.ref;
    else if (PRONOUN.test(scrub(raw)) || (ref && !ref.strict)) ref = lastRef || ctx.personRef || ref;
    if (ref && ref.strict && u.whole && !u.list && LABEL_END.test(raw)) label = { ref: ref, end: u.line };
    u.ref = ref;
    let outcome = outcomeOf(raw);
    if (!outcome && !(ref && ref.final)) outcome = inForceOf(raw);
    if (!outcome && ref && ref.paxt && !ref.final) outcome = paxtDoneOf(raw);
    if (!outcome && ref && ref.ours && oursFares(raw) && !oursSafe(raw)) outcome = 'a word on how the team\'s own proposal fares';
    /* a heading takes the proposal the first sentence under it names */
    if (outcome && !ref && u.heading) {
      for (let k = i + 1; k < units.length && !units[k].heading; k++) { const r2 = refOf(textOf(units[k]), ctx, true); if (r2) { ref = r2; break; } }
    }
    /* with the team's own proposal in play (the person asked about it, or a tool line carries its mark), an outcome
       sentence that names no proposal is read as about it (RT-dasha-02) */
    if (outcome && !ref && ctx.oursInPlay) ref = { ours: true, strict: false };
    if (outcome && ref) problems.push({ kind: 'outcome', unit: i, raw: raw.trim(), ours: !!ref.ours, phrase: outcome });
    /* quotes from a document read this turn: a > line must be the document's own, word for word */
    if (ctx.docs.length) {
      if (u.quote && (!units[i - 1] || units[i - 1].line !== u.line)) {
        const lineText = view.split('\n')[u.line].replace(/^\s*>\s?/, '');
        if (lineText.split(/\s+/).length >= 3 && !quoted(lineText, ctx, false)) units.forEach((v, k) => { if (v.line === u.line) problems.push({ kind: 'quote', unit: k, raw: lineText.trim() }); });
      } else if (!u.quote) {
        const qre = new RegExp('["' + LDQ + ']([^"' + LDQ + RDQ + '\\n]{12,400})["' + RDQ + ']', 'g'), prose = raw.replace(/`[^`\n]*`/g, sp);
        while ((m = qre.exec(prose))) {
          if (m[1].trim().split(/\s+/).length < 5) continue;
          if (!quoted(m[1], ctx, !SAYS.test(prose.slice(0, m.index)))) problems.push({ kind: 'quote', unit: i, raw: m[1].trim() });
        }
      }
    }
    /* figures: none in the clause of a hypothesis; in a sentence dated to an earlier day, only a figure her notes give
       with a date stands without a tool */
    const sc = scrub(raw), strictRef = ref && ref.strict, free = freeSpans(sc, !!refOf(raw, ctx, true)), hist = historical(raw, ctx.now);
    /* the team's own tally: a sentence that names the team's own proposal, or says "it" just after naming it, and names
       no other, gives the yes, no and net of the team's own line (RT-dasha-06) */
    const named = refOf(raw, ctx, true);
    const ownSaid = named ? !!named.ours : !!(lastRef && lastRef.ours && PRONOUN.test(sc) && !DEFINITE.test(sc));
    if (ctx.own && ownSaid && !hist && !othersIn(raw, ctx) && !COMPARE.test(sc) && !DEFINITE.test(sc.replace(OURS_REF_G, ' '))) {
      tallySaid(sc).forEach((f) => {
        const want = ctx.own[f.word];
        if (want == null || free.some((s) => f.at >= s[0] && f.at < s[1]) || parseFloat(f.value) === want) return;
        if (!problems.some((p) => p.unit === i && p.kind === 'figure' && p.value === f.value)) problems.push({ kind: 'figure', unit: i, raw: f.raw, value: f.value, word: f.word, own: true, line: plainLine(ctx.own.text) });
      });
    }
    figuresIn(raw, strictRef || OURS_REF.test(sc) || /\bthe\s+[\w.'-]+(?:\s+[\w.'-]+){0,3}\s+proposal\b/i.test(sc)).forEach((f) => {
      if (free.some((s) => f.at >= s[0] && f.at < s[1])) return;
      if (hist && ctx.datedNums.has(f.value)) return;
      if (known(f, ctx) || constant(f.value, sc.toLowerCase())) return;
      if (!problems.some((p) => p.unit === i && p.kind === 'figure' && p.value === f.value)) problems.push({ kind: 'figure', unit: i, raw: f.raw, value: f.value, word: f.word });
    });
  });
  return { problems: problems, units: units };
}
/* the round goes to her for anything but an outcome sentence about the team's own proposal, which is only ever cut */
function needsRound(found) { return found.problems.some((p) => !(p.kind === 'outcome' && p.ours)); }

/* ---------- the private correction round ---------- */
function note(problems) {
  const say = (list) => list.filter((x, i, a) => a.indexOf(x) === i).slice(0, 6).map((x) => '"' + String(x).replace(/\s+/g, ' ').slice(0, 160) + '"').join(', ');
  const figs = problems.filter((p) => (p.kind === 'figure' && !p.own) || p.kind === 'line').map((p) => p.raw);
  const own = problems.filter((p) => p.kind === 'figure' && p.own);
  const quotes = problems.filter((p) => p.kind === 'quote').map((p) => p.raw);
  const outs = problems.filter((p) => p.kind === 'outcome').map((p) => p.raw);
  const parts = ['[Automatic figure check. This note comes from the runtime, not from the person.]'];
  if (figs.length) parts.push('Your last reply gives figures that no tool returned in this answer and that the person did not write: ' + say(figs)
    + '. Every governance figure (a tally, a net, a threshold, a count of votes or keys, a superblock or cutoff height, a proposal\'s ask, a PAXT hash or line) must come from a tool in this answer or from the person\'s own words. Call the tool again for any figure you need, or leave the figure out.');
  if (own.length) parts.push('It gives the team\'s own proposal figures that its own line does not carry: ' + say(own.map((p) => p.raw))
    + '. The team\'s own line in this answer reads: "' + own[0].line + '". Give the team\'s own tally only from that line.');
  if (quotes.length) parts.push('It quotes words that are not in the document as written: ' + say(quotes) + '. Quote a document only by copying its lines exactly, or do not quote it.');
  if (outs.length) parts.push('It says how a named proposal or PAXT will fare, or how to vote on it, or whether to join or sign it: ' + say(outs)
    + '. Say that only as facts (the tally, the line, the window, the round, the count so far), with no forecast and no word on how anyone should vote or whether to join or sign. A PAXT is decided at its close: until the tool says its count is final, it is not in force.');
  parts.push('Write your whole reply again. Keep everything that was right, do not mention this check or apologise, and answer as if it were your first reply.');
  return parts.join(' ');
}

/* ---------- what is still wrong after it ---------- */
const STOPW = { that: 1, this: 1, with: 1, from: 1, have: 1, been: 1, they: 1, them: 1, will: 1, what: 1, when: 1, your: 1, their: 1,
  there: 1, which: 1, would: 1, about: 1, into: 1, than: 1, then: 1, only: 1, also: 1, just: 1, still: 1, right: 1, more: 1 };
/* a tool line as a reader can take it: no proposal title (a stranger's words), no hash, no note meant for her, and
   only its first sentence that carries a figure */
function plainLine(l) {
  const s = String(l).replace(/^\s*-\s+/, '').replace(/\s*\|\s*"(?:[^"\\\n]|\\.)*"\s+by\s+[^|\n]*/, ' ').replace(/\s*\|\s*hash\s+[0-9a-f?]{1,64}/i, '')
    .replace(OUR_NOTE, '').replace(/\s+/g, ' ').trim();
  const first = sentences(s).map((x) => x.text.trim()).find((x) => /\d/.test(x)) || s;
  return first.slice(0, 300);
}
/* the tool's own line for a sentence whose figure no tool carried: the one that shares the most with it */
function bestLine(u, figs, ctx) {
  const words = (String(u.text).toLowerCase().match(/[a-z]{4,}/g) || []).filter((w, i, a) => !STOPW[w] && a.indexOf(w) === i);
  const want = figs.map((f) => String(f.word || '').toLowerCase()).filter((w) => w && w !== 'dash');
  let best = null, score = 2;
  ctx.lines.forEach((l) => {
    const low = l.text.toLowerCase();
    let s = 0;
    words.forEach((w) => { if (low.indexOf(w) >= 0) s++; });
    want.forEach((w) => { if (low.indexOf(w) >= 0) s += 2; });
    if (u.ref && ((u.ref.keys && u.ref.keys.some((k) => low.indexOf(k) >= 0)) || (u.ref.ours && l.ours))) s += 4;
    if (s > score) { score = s; best = l.text; }
  });
  return best ? plainLine(best) : null;
}
/* a table row with the named cells emptied, its bars where they were */
function blankCells(row, ks) {
  const parts = row.split('|'), lead = /^\s*\|/.test(row) ? 1 : 0;
  ks.forEach((k) => { const at = k + lead; if (at < parts.length) parts[at] = parts[at].replace(/\S(?:[\s\S]*\S)?/, ''); });
  return parts.join('|');
}
const FALLBACK = 'I could not check the figures for that answer against a live reading just now. The live ballot is at https://www.dashcentral.org, and the PAXT records are at ' + PAGE + '.';
function cut(text, found, ctx) {
  const reply = String(text || ''), byUnit = new Map();
  found.problems.forEach((p) => { const l = byUnit.get(p.unit) || []; l.push(p); byUnit.set(p.unit, l); });
  if (!byUnit.size) return { text: reply, cut: 0, replaced: 0 };
  let out = reply, cutN = 0, replaced = 0;
  Array.from(byUnit.keys()).sort((a, b) => found.units[b].start - found.units[a].start).forEach((i) => {
    const u = found.units[i], list = byUnit.get(i);
    let head = out.slice(0, u.start), tail = out.slice(u.end);
    /* a cell of a table is emptied, and the row keeps its other cells */
    if (u.row && list.every((p) => typeof p.cell === 'number')) {
      out = head + blankCells(out.slice(u.start, u.end), list.map((p) => p.cell)) + tail;
      cutN++;
      return;
    }
    let put = '';
    if (!u.code && !u.row && list.every((p) => p.kind === 'figure')) {
      /* a tally given the team's own proposal from another line is put right with the team's own line (RT-dasha-06) */
      const ownFix = list.find((p) => p.own), line = ownFix ? ownFix.line : bestLine(u, list, ctx);
      if (line) {
        const marker = (/^\s*(?:[-*+]|\d{1,2}[.)])\s+/.exec(u.text) || [''])[0];
        put = marker + 'From the live reading: ' + line + (/[.!?]$/.test(line) ? '' : '.');
        /* where a room reads her, the line goes through quiet as well, so no stranger's link or mention can ride in it
           (RT-dasha-03); the DashCentral link is left out there rather than shown as removed */
        if (ROOMS[ctx.surface]) put = require('./_learn.js').quiet(put.replace(/\s*\|?\s*https:\/\/www\.dashcentral\.org\/p\/[^\s|]+/g, ''), 300);
        replaced++;
      }
    }
    if (!put) {
      cutN++;
      /* the space beside a removed sentence goes with it, so "A. B. C." becomes "A. C." */
      if (/[ \t]$/.test(head) && (/^[ \t]/.test(tail) || /^(?:\n|$)/.test(tail))) head = head.replace(/[ \t]+$/, '');
      if (/(?:^|\n)$/.test(head)) tail = tail.replace(/^[ \t]+/, '');
      /* a whole line removed takes its line break with it */
      if (/(?:^|\n)$/.test(head) && /^(?:\n|$)/.test(tail)) { if (tail) tail = tail.slice(1); else head = head.replace(/\n$/, ''); }
    }
    out = head + put + tail;
  });
  /* a line left with only a list mark, and a code block left empty, go too */
  out = out.split('\n').filter((l) => !l.trim() || !/^\s*(?:[-*+>]|\d{1,2}[.)])\s*$/.test(l)).join('\n')
    .replace(/(?:^|\n)[ \t]*(?:```|~~~)[^\n]*\n[ \t]*(?:```|~~~)[ \t]*(?=\n|$)/g, '')
    .replace(/\n{3,}/g, '\n\n').trim();
  if (!out.replace(/\[\/[a-z0-9-]+\]/gi, '').trim()) out = FALLBACK;
  return { text: out, cut: cutN, replaced: replaced };
}

/* ---------- lines and draft links: the check's own link on the web, and neither where a room reads her ---------- */
const ROOM_LINE = /(`?)\bpaxt[12] [a-z0-9-]+(?:\/[a-z0-9-]+)? [a-z0-9+-]+ [0-9a-f]{32}(?:[0-9a-f]{32})?(?: #\d+)?\b(`?)/gi;
function links(text, ctx) {
  let s = String(text || '');
  if (ROOMS[ctx.surface]) {
    /* a line to sign never goes where a room reads her, whoever wrote it out: the page gives it */
    s = s.replace(ROOM_LINE, (m, a, b) => ((a && b) ? ON_PAGE : a + ON_PAGE + b))
      .replace(/(?:```|~~~)[^\n]*\n[ \t]*(the line on the page, www\.dashsupport\.team\/paxt)[ \t]*\n[ \t]*(?:```|~~~)/g, '$1');
  }
  if (s.indexOf('#draft=') < 0) return s;
  return s.replace(DRAFT_LINK, (m) => {
    const tail = (/\.+$/.exec(m) || [''])[0], got = m.slice(0, m.length - tail.length);
    if (ROOMS[ctx.surface]) return 'www.dashsupport.team/paxt' + tail;
    const full = /^https?:\/\//i.test(got) ? got : 'https://' + (/^www\./i.test(got) ? got : 'www.' + got);
    if (ctx.links.indexOf(full) >= 0) return full + tail;
    if (!ctx.links.length) return PAGE + tail;
    let best = ctx.links[0], bl = -1;
    ctx.links.forEach((l) => { let k = 0; while (k < l.length && k < full.length && l[k] === full[k]) k++; if (k > bl) { bl = k; best = l; } });
    return best + tail;
  });
}

/* ---------- while she writes: with the team's own proposal in play, only whole sentences show, and none that says how
   it will fare (the check cuts that sentence from the answer; it must not be read on the screen first) ---------- */
function clearTo(text, ctx, seen) {
  const s = String(text || '');
  let end = s.lastIndexOf('\n') + 1, m;
  const re = /[.!?]["')\]*_]*[ \t\n]/g;
  while ((m = re.exec(s))) if (m.index + m[0].length > end) end = m.index + m[0].length;
  /* nothing new is whole yet: what was clear stays clear */
  if (end <= (seen || 0)) return { at: seen || 0, stop: false };
  const found = check(s.slice(0, end), ctx);
  const bad = found.problems.filter((p) => p.kind === 'outcome' && p.ours).map((p) => found.units[p.unit].start);
  return bad.length ? { at: Math.min.apply(null, bad), stop: true } : { at: end, stop: false };
}

module.exports = { check, note, cut, links, context, notesFrom, needsRound, figuresIn, outcomeOf, unitsOf, historical, clearTo, oursAsked,
  SOURCES, ROOMS, NOTE_IDS };
