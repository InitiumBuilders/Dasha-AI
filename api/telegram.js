/* POST /api/telegram?t=<bot_token> — Dasha as a Telegram bot.
   Anyone can mint their own Dasha: create a bot with @BotFather, then point its webhook here
   with their token in the URL. We never store the token — it lives in THEIR webhook URL and
   is used only to reply to the update Telegram just sent us. */
const { askDasha, humanSupport, HUMAN_LINK } = require('./_brain.js');
const hours = require('./_hours.js');
const help = require('./_help.js');
const paxt = require('./_paxt.js');
const crypto = require('crypto');
const guard = require('./_guard.js');   /* keys, recovery phrases, signatures, PAXT lines and addresses, found by code */
const { OURS, DISCLOSURE } = require('./_ours.js');

const meCache = new Map(); // botToken -> {username, id, at}
/* who she is on this token: her username, in lower case, and her own user id (getMe's id, which is also the number
   a bot token starts with) */
async function botMe(t) {
  const hit = meCache.get(t);
  if (hit && Date.now() - hit.at < 6 * 36e5) return hit;
  try {
    const r = await fetch('https://api.telegram.org/bot' + t + '/getMe');
    const d = await r.json();
    const u = d && d.result && d.result.username ? d.result.username.toLowerCase() : null;
    if (u) {
      const me = { username: u, id: String(d.result.id || String(t).split(':')[0]), at: Date.now() };
      meCache.set(t, me); if (meCache.size > 500) meCache.clear(); return me;
    }
  } catch (e) {}
  return null;
}
/* THE COST GUARD (2026-11-12). This address is public and an answer here is written by the deeper mind, so a forged
   update must never reach the model. The token has to look like a bot token and belong to a real bot (getMe, kept
   six hours). When TELEGRAM_BOT_IDS is set (bot ids, comma-separated: the number before the colon in a token), only
   those bots and the team's own are served. Then each chat and each bot gets an hourly share. Best-effort and per
   running instance, like /api/chat's own limits. */
const TOKEN = /^(\d{6,12}):[A-Za-z0-9_-]{30,60}$/;
function botAllowed(t) {
  const m = TOKEN.exec(String(t || ''));
  if (!m) return false;
  if (t === process.env.TELEGRAM_BOT_TOKEN) return true;
  const ids = String(process.env.TELEGRAM_BOT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return !ids.length || ids.indexOf(m[1]) >= 0;
}
/* THE FORGE GUARD (2026-11-25). A request with no ?t= is served as the team's own bot, so it has to show that it came
   from Telegram. When TELEGRAM_WEBHOOK_SECRET is set (the secret_token given to setWebhook), the header Telegram sends
   must match it. Until then, the connecting address must be in one of Telegram's webhook ranges, read from Vercel's
   own client-address header, which a client cannot set (fromTelegram in _hours.js; core.telegram.org/bots/webhooks).
   Without this, anyone could make the team bot open a poll with any question in a group it sits in, or answer there
   as Dasha. A bot whose own token rides in ?t= is unchanged: only its owner and Telegram know that address. */
function fromTeamWebhook(req) {
  const want = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (want) {
    const a = Buffer.from(String((req.headers && req.headers['x-telegram-bot-api-secret-token']) || '')), b = Buffer.from(want);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return hours.fromTelegram(req);
}
const CHAT_PER_HOUR = 24, BOT_PER_HOUR = 240;
const tgHits = new Map();   /* key -> [timestamps] */
function tgLimited(key, cap) {
  const now = Date.now(), a = (tgHits.get(key) || []).filter((x) => now - x < 36e5);
  if (a.length >= cap) { tgHits.set(key, a); return true; }
  a.push(now); tgHits.set(key, a);
  if (tgHits.size > 8000) tgHits.clear();
  return false;
}
/* retries from Telegram (slow tool rounds) must never double-answer */
const seen = new Map(); // update_id -> ts
function isDupe(id) {
  if (id == null) return false;
  const now = Date.now();
  for (const [k, v] of seen) if (now - v > 6e5) seen.delete(k);
  if (seen.has(id)) return true;
  seen.set(id, now);
  if (seen.size > 2000) seen.clear();
  return false;
}
async function typing(t, chatId, thread) {
  try {
    await fetch('https://api.telegram.org/bot' + t + '/sendChatAction', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, message_thread_id: thread || undefined, action: 'typing' }),
    });
  } catch (e) {}
}
/* replyTo: the message answered. The answer still goes out if that message was deleted first, as a person may do
   right after pasting a key. thread: the forum topic it was asked in, so the answer stays there. */
async function send(t, chatId, text, replyTo, thread) {
  const chunks = [];
  for (let s = String(text); s.length; s = s.slice(3800)) chunks.push(s.slice(0, 3800));
  for (const c of chunks) {
    await fetch('https://api.telegram.org/bot' + t + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, message_thread_id: thread || undefined, text: c,
        reply_parameters: replyTo ? { message_id: replyTo, allow_sending_without_reply: true } : undefined,
        link_preview_options: { is_disabled: true } }),
    }).catch(function () {});
  }
}

const INTRO = 'Hi, I am Dasha — the Dash support AI, built by the community-led Dash Support Team.\n\nI can search the official Dash docs live, read current DashCentral proposals with real vote counts, check network stats, and look up any transaction or address. Ask me about wallets, masternodes, Platform data contracts, developer code, or governance.\n\nIn groups: mention me, reply to me, or use /ask.\n\nCommands:\n/ask <question> — ask me directly\n/skills — what I can do\n/human-support — reach a real person\n/helped <hours> <what you did> — helped a builder? get credited (in the team group)\n/paxt — an agreement a group signs with its Dash keys, and its count\n\nMore: https://dashsupport.team/dasha-ai';

const SKILLS_MSG = 'What I can reach, live:\n\n🔎 The official Dash docs (docs.dash.org) — I search them and cite real pages\n🏛 DashCentral governance — every active proposal, votes, passing status, superblock timing\n📊 Network stats — height, difficulty, 24h volume, mempool\n🔗 Any transaction — confirmations + InstantSend/ChainLock status\n💼 Any address — balance and history (public chain data)\n🧩 Dash Platform — any state transition (and why it failed), data contract, identity or .dash name, mainnet or testnet\n\nWhat I do:\nBuilder help (Platform data contracts, JSON schemas, EvoSDK code, DAPI debugging) · masternode + evonode guidance · governance and proposal analysis · scam checks · wallet safety · merchant integration · learning paths.\n\nWhat I never do:\nAsk for your seed phrase or keys. Give price or investment advice.\n\nStuck? /human-support reaches a real person.';

/* the bot a command is written for: '' for a bare /command, the lower-case name after @ for /command@name, null when
   the text is not a command. Where she reads the whole room (as an admin, or with privacy mode off), Telegram also
   brings her /command@AnotherBot, and that one is not hers. */
function commandFor(text) {
  const m = /^\/[A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*(?:@([A-Za-z0-9_]+))?/.exec(text);
  return m ? (m[1] || '').toLowerCase() : null;
}
/* her earlier words are her own messages only. A reply to any other bot (a lookalike that posts "this PAXT is in
   force", or the stand-in sender of a message sent as a channel) never reaches the model as hers, and neither does a
   forum topic's opening service message. */
function replyToHer(msg, me) {
  const r = msg.reply_to_message;
  return !!(me && r && r.from && r.from.is_bot === true && String(r.from.id) === me.id && !r.forum_topic_created);
}

/* THE KEY GUARD's words on Telegram (api/_guard.js finds; nothing caught is repeated or logged) */
const DELETE_IN_GROUP = 'Delete your message now. Everyone in this group can read it.';
const DELETE_IN_PRIVATE = 'You can delete your message from this chat too.';
/* no lookup of an address a person sends on Telegram: here it comes with a Telegram name, and a lookup could tie that
   name to a masternode (design/dasha-governance-agent.md feature 6) */
const ADDRESS_GROUP = "I don't look up an address posted in a group. Here it sits beside your Telegram name for everyone in the room, and it can tie you to a masternode. Ask me in the web chat, where no Telegram name comes with it: https://www.dashsupport.team/dasha";
const ADDRESS_PRIVATE = "I don't look up an address sent to me on Telegram, because here it arrives with your Telegram account. Ask me in the web chat instead: https://www.dashsupport.team/dasha";
/* the room rule, said in a private chat, where there is no room (cross-n1) */
const LINE_PRIVATE = 'A signed line goes through the page, never through Telegram, so it is never tied to a Telegram account: https://www.dashsupport.team/paxt';
/* a support note loses its addresses, signatures and signed lines on the way to the team's group (cross-02) */
const NOTE_MASKED = 'I took the address, signature or signed line out of your note before it went to the team, because in the team\'s group it would sit beside your Telegram name.';
/* a phrase sent in two messages (door-10): each chat and sender's last message meant for her is kept ten minutes, in
   this running instance's memory only (never written, never logged), and read together with the next one */
const lastSaid = new Map();   /* chat:sender -> { text, at } */
function heldWithLast(key, q) {
  const now = Date.now();
  for (const [k, v] of lastSaid) if (now - v.at > 6e5) lastSaid.delete(k);
  const prev = lastSaid.get(key);
  lastSaid.set(key, { text: String(q).slice(-2000), at: now });
  if (lastSaid.size > 2000) lastSaid.clear();
  if (prev && guard.secret(prev.text + '\n' + q)) { lastSaid.delete(key); return true; }
  return false;
}
/* the guard reads a message as sent and as the model would get it: taking her name out can join a phrase's halves */
function scanBoth(sent, asked) {
  const a = guard.scan(sent), b = asked === sent ? a : guard.scan(asked);
  return { key: a.key || b.key, phrase: a.phrase || b.phrase, signature: a.signature || b.signature, line: a.line || b.line, address: a.address || b.address };
}

/* /signal as far as the Bot API goes (core.telegram.org/bots/api#sendpoll): anonymous, results hidden until it
   closes, closed after 72 hours, protected from forwarding (a forwarded poll can still be answered), and saying on
   its face that it binds no one. In a group only an admin opens one, and only in a room of ten members or more. */
const SIGNAL_HOURS = 72, SIGNAL_MIN_MEMBERS = 10;
const SIGNAL_SMALL = 'I open a Signal only in a room of ten members or more, because in a smaller room the count can show how each person answered.';
const SIGNAL_DESCRIPTION = 'Anyone in this room can answer, once per account, however many votes they hold. It binds no one. A count that binds is signed on the page.';
const SIGNAL_NOTE = 'A Signal shows where the room stands and binds no one. For a count that binds, each key signs one line: https://www.dashsupport.team/paxt';
/* when Telegram does not say how many are in the room, no poll opens (cross-05) */
const SIGNAL_UNKNOWN = 'I could not read how many are in this room just now, so I opened no Signal. Try again in a minute.';
/* a poll is the bot's own words, so an address never rides in one (door-07) */
const SIGNAL_ADDRESS = 'A Signal carries no address: in the poll it would be the bot\'s own words, in front of the whole room.';
const signalNote = (closes) => 'This Signal closes at ' + new Date(closes * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC, and its results stay hidden until then. ' + SIGNAL_NOTE;
/* she runs no straw poll on the team's own proposal (safety.judge S6): from the team's agent it would read as a hint on
   the vote. A question is the team's when it names the team beside a ballot word, or, in the team's own group, when it
   says "our proposal" or "the team's funding", or asks whether "we" get paid. A proposal given by its hash alone could
   be the team's, so a hash beside a ballot word gets no poll either. The disclosure goes with a refusal only when the
   question names a proposal, the treasury or a payment, so it is never said of a question about something else. */
const BALLOT_WORDS = /\b(?:vot(?:e|es|ed|ing|er|ers)|fund(?:s|ed|ing)?|pass(?:es|ed|ing)?|proposals?|treasury|superblocks?|ballots?|approv(?:e|ed|al)|reject(?:s|ed|ion)?|paid|payouts?)\b/i;
const PROPOSAL_WORDS = /\b(?:proposals?|treasury|superblocks?|ballots?|funding|budget)\b/i;
const RECEIVE_WORDS = /\b(?:pass(?:es|ed|ing)?|paid|funded|approv(?:ed|al)|reject(?:ed|ion)|payouts?)\b/i;
const TEAM_PROPOSAL = /\b(?:our|(?:our|the)\s+team(?:'|’)?s)\s+(?:own\s+)?(?:treasury\s+)?(?:proposal|funding|budget|ask|request)s?\b/i;
const TEAM_FUNDED = /\b(?:we|us)\b[^?!.]*\b(?:pass(?:es|ed|ing)?|paid|funded|approved|rejected)\b|\bfund(?:s|ed|ing)?\s+us\b/i;
const HASH64 = /\b[0-9a-f]{64}\b/i;
const SIGNAL_OURS = "I don't open a Signal that could be about our own team's proposal. A poll I ran on the team's funding would read as a hint about how to vote.";
const SIGNAL_HASH = "I don't open a Signal on a proposal given only by its hash, because I can't tell from the hash whether it is our own team's. Name the proposal instead.";
/* the team's everyday names, for Signals only: DST, and Dash Support without "Team" (door-09). OURS stays as it is
   for the watch and the digest. */
const TEAM_NAMES = /\bdst\b|\bdash[\s_-]*support\b/i;
function signalRefusal(asked, teamRoom) {
  const named = OURS.test(asked) || TEAM_NAMES.test(asked) || (teamRoom && TEAM_PROPOSAL.test(asked));
  if (named && BALLOT_WORDS.test(asked)) return SIGNAL_OURS + (PROPOSAL_WORDS.test(asked) || RECEIVE_WORDS.test(asked) ? '\n\n' + DISCLOSURE : '');
  if (teamRoom && TEAM_FUNDED.test(asked)) return SIGNAL_OURS;
  if (HASH64.test(asked) && BALLOT_WORDS.test(asked)) return SIGNAL_HASH;
  return null;
}
/* an admin of the group, as Telegram says: getChatMember first (Telegram guarantees it only where the bot is an
   admin), then the group's list of admins (getChatAdministrators) when that does not say yes. A message sent as the
   group itself comes from one of its anonymous admins. */
async function signalAdmin(t, msg) {
  if (msg.sender_chat && String(msg.sender_chat.id) === String(msg.chat.id)) return true;
  if (!msg.from) return false;
  if (await hours.isAdmin(t, msg.chat.id, msg.from.id) === true) return true;
  try {
    const r = await fetch('https://api.telegram.org/bot' + t + '/getChatAdministrators?chat_id=' + encodeURIComponent(msg.chat.id));
    const d = await r.json();
    return !!(d && d.ok && Array.isArray(d.result) && d.result.some((a) => a && a.user && String(a.user.id) === String(msg.from.id) && (a.status === 'creator' || a.status === 'administrator')));
  } catch (e) { return false; }
}
/* how many members the room has, or null when Telegram did not say */
async function memberCount(t, chatId) {
  try {
    const r = await fetch('https://api.telegram.org/bot' + t + '/getChatMemberCount?chat_id=' + encodeURIComponent(chatId));
    const d = await r.json();
    return d && d.ok && typeof d.result === 'number' ? d.result : null;
  } catch (e) { return null; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).json({ ok: true, hint: 'Telegram webhook endpoint. See https://dashsupport.team/dasha-ai' });
  /* Always 200 fast so Telegram doesn't retry-storm; do the work before responding (Vercel functions
     can't reliably continue after res.end). */
  const t = (req.query && req.query.t) || process.env.TELEGRAM_BOT_TOKEN;
  if (!botAllowed(t)) return res.status(200).json({ ok: true });   /* not a bot token, or not one of ours when the list is set */
  if (req.query && req.query.t && !hours.fromTelegram(req)) { console.log(hours.source(req) + ' refused: a bot token in the address, not sent by Telegram'); return res.status(200).json({ ok: true }); }   /* every bot's webhook comes from Telegram's ranges; a forged ?t= could reach /human-support, which posts into the team's group with the team's own bot */
  if (!(req.query && req.query.t) && !fromTeamWebhook(req)) { console.log(hours.source(req) + ' refused'); return res.status(200).json({ ok: true }); }   /* the team bot, not sent by Telegram */
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const msg = body && (body.message || body.channel_post);
  console.log(hours.source(req));
  try {
    if (!t || !msg || !msg.chat || !msg.text) return res.status(200).json({ ok: true });
    /* Telegram sends 4,096 characters at most (8,192 UTF-16 units leaves room for emoji): a longer text did not come
       from Telegram, and the guard never reads it (door-11) */
    if (typeof msg.text !== 'string' || msg.text.length > 8192) return res.status(200).json({ ok: true });
    if (isDupe(body.update_id)) return res.status(200).json({ ok: true, dupe: true });
    const chatId = msg.chat.id, text = msg.text.trim(), isGroup = msg.chat.type !== 'private';
    /* another bot's message gets no answer, so two bots can never keep each other talking (Telegram asks this of bots
       that hear bots). A person who posts as the group or as a channel shows a stand-in bot as the sender, and
       Telegram names that chat in sender_chat: such a message is still a person's. */
    if (msg.from && msg.from.is_bot && !msg.sender_chat) return res.status(200).json({ ok: true });
    const me = await botMe(t), uname = me ? me.username : null;
    /* a command written for another bot (/paxt@AnotherBot) is not hers. While her own name is unknown, only a bare
       command is. */
    const target = commandFor(text);
    if (target && target !== uname) return res.status(200).json({ ok: true });
    const thread = msg.is_topic_message ? msg.message_thread_id : undefined;
    const at = uname ? '@' + uname + '(?![A-Za-z0-9_])' : null;   /* her name alone, never the start of a longer one */
    const mentioned = !!at && new RegExp(at, 'i').test(text);
    const toHer = replyToHer(msg, me);
    /* what the model would get: the question after /ask, with her name taken out */
    const isAsk = /^\/ask\b/i.test(text);
    let q = text;
    if (isAsk) q = q.replace(/^\/ask(@\w+)?\s*/i, '');
    if (mentioned) q = q.replace(new RegExp(at, 'ig'), '').trim();

    /* THE KEY GUARD (2026-11-25), on every message meant for her, command or question, before anything is done with
       it: a private key or a recovery phrase gets a plain warning, and a signature or a PAXT line gets the room rule.
       Neither reaches the model, the team's group, a ledger or a poll, and neither is repeated or logged. */
    const found = (!isGroup || target !== null || mentioned || toHer) ? scanBoth(text, q) : null;
    const halves = found && !found.key && !found.phrase && heldWithLast(chatId + ':' + ((msg.from && msg.from.id) || (msg.sender_chat && msg.sender_chat.id) || ''), q);
    if (found && (found.key || found.phrase || halves)) { await send(t, chatId, guard.SECRET_WARNING + '\n\n' + (isGroup ? DELETE_IN_GROUP : DELETE_IN_PRIVATE), msg.message_id, thread); return res.status(200).json({ ok: true }); }
    if (found && (found.signature || found.line)) { await send(t, chatId, isGroup ? paxt.IN_ROOM : LINE_PRIVATE, msg.message_id, thread); return res.status(200).json({ ok: true }); }

    /* /topicid — reply with this chat + topic thread id, so the feed mirror can target the DASHA-AI topic */
    if (text.toLowerCase().startsWith('/topicid')) {
      const topic = msg.message_thread_id || null;
      const reply = 'chat_id: ' + chatId + (topic ? ('\nmessage_thread_id (this topic): ' + topic) : '\n(this is the General channel — no topic thread id)');
      await fetch('https://api.telegram.org/bot' + t + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, message_thread_id: topic || undefined, text: reply }) });
      return res.status(200).json({ ok: true, topicid: { chat: chatId, thread: topic } });
    }

    /* /hours: the leads log their hours in the team group (api/_hours.js owns who may, and where);
       anyone else's /hours, and anyone's /helped, is credited in Help given (api/_help.js) */
    if (/^\/hours(@\w+)?\b/i.test(text)) {
      const reply = await hours.handle(t, msg, req);
      if (reply) await send(t, chatId, reply, msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }
    if (/^\/helped(@\w+)?\b/i.test(text)) {
      const reply = await help.handleTelegram(t, msg, req);
      if (reply) await send(t, chatId, reply, msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }

    /* A Telepaxt: where a PAXT stands, and a quick Signal poll for the room (api/_paxt.js). She is the clerk here:
       she holds no key, and a signed line never passes through a room, where it would tie a name to a masternode. */
    if (/^\/(paxt|tally)(@\w+)?\b/i.test(text)) {
      await typing(t, chatId, thread);
      await send(t, chatId, await paxt.telegram(text), msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }
    if (/^\/(vote|sign)(@\w+)?\b/i.test(text)) { await send(t, chatId, isGroup ? paxt.IN_ROOM : LINE_PRIVATE, msg.message_id, thread); return res.status(200).json({ ok: true }); }
    if (/^\/signal(@\w+)?\b/i.test(text)) {
      const sp = paxt.parseSignal(text);
      if (!sp) { await send(t, chatId, paxt.SIGNAL_USAGE, msg.message_id, thread); return res.status(200).json({ ok: true }); }
      if (!isGroup) { await send(t, chatId, SIGNAL_SMALL, msg.message_id, thread); return res.status(200).json({ ok: true }); }   /* a private chat is a room of two */
      /* in a group only an admin opens a poll, so a room is not filled with them */
      if (!(await signalAdmin(t, msg))) { await send(t, chatId, 'A Signal poll is opened by an admin of this group.', msg.message_id, thread); return res.status(200).json({ ok: true }); }
      if (found && found.address) { await send(t, chatId, SIGNAL_ADDRESS, msg.message_id, thread); return res.status(200).json({ ok: true }); }
      const refused = signalRefusal(sp.question + ' ' + sp.options.join(' '), hours.teamChat(t, chatId));
      if (refused) { await send(t, chatId, refused, msg.message_id, thread); return res.status(200).json({ ok: true }); }
      /* a room smaller than ten gets no poll, and neither does a room whose size Telegram did not give (cross-05) */
      const members = await memberCount(t, chatId);
      if (members === null) { await send(t, chatId, SIGNAL_UNKNOWN, msg.message_id, thread); return res.status(200).json({ ok: true }); }
      if (members < SIGNAL_MIN_MEMBERS) { await send(t, chatId, SIGNAL_SMALL, msg.message_id, thread); return res.status(200).json({ ok: true }); }
      const closes = Math.floor(Date.now() / 1000) + SIGNAL_HOURS * 3600;
      let opened = null;
      try {
        const r = await fetch('https://api.telegram.org/bot' + t + '/sendPoll', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, message_thread_id: thread || undefined, question: sp.question,
            options: sp.options.map(function (o) { return { text: o }; }), is_anonymous: true, allows_multiple_answers: false,
            hide_results_until_closes: true, close_date: closes, protect_content: true, description: SIGNAL_DESCRIPTION }),
        });
        opened = await r.json();
      } catch (e) { opened = null; }
      if (!opened || opened.ok !== true) return res.status(200).json({ ok: true });   /* no poll, so nothing more is said */
      await send(t, chatId, signalNote(closes), (opened.result && opened.result.message_id) || msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }

    if (/^\/(start|help)\b/i.test(text)) { await send(t, chatId, INTRO, undefined, thread); return res.status(200).json({ ok: true }); }
    if (/^\/skills\b/i.test(text)) { await send(t, chatId, SKILLS_MSG, undefined, thread); return res.status(200).json({ ok: true }); }

    if (/^\/human[-_ ]?support\b/i.test(text)) {
      /* the note goes into the team's group with the team's own token, so only for a bot that is real (getMe answered
         for this token): a made-up token in a webhook address someone else set never reaches the group */
      if (!me) return res.status(200).json({ ok: true });
      /* who and where are read like the note (door-02, cross-02). '@' only for a real username; a first name is shown as
         a name, so "AugustJames" in a group titled "Dash Core Group" reads as what it is. A name or a title that holds
         anything the guard finds is left out. The note's addresses, signatures and signed lines are masked. */
      const holds = (s) => { const f = guard.scan(String(s || '')); return f.key || f.phrase || f.signature || f.line || f.address; };
      const from = msg.from || null;
      const name = from && from.first_name && !holds(from.first_name) ? from.first_name : null;
      const who = !from ? 'someone' : from.username ? '@' + from.username : (name ? '"' + name + '" (first name only, no username)' : 'someone with no username');
      const where = !isGroup ? 'a direct chat' : (msg.chat.title && !holds(msg.chat.title) ? 'a group titled "' + msg.chat.title + '"' : 'a group');
      const raw = text.replace(/^\/human[-_ ]?support(@\w+)?\b/i, '').trim();
      const detail = guard.redact(raw);
      const reply = await humanSupport(who + ' in ' + where + (detail ? (': ' + detail) : ''), 'telegram', String((from && from.id) || chatId));
      await send(t, chatId, reply + (detail !== guard.unseen(raw) ? '\n\n' + NOTE_MASKED : ''), msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }

    /* group etiquette: only answer when addressed (a command for her, her name, or a reply to her own message) */
    if (isGroup && !mentioned && !isAsk && !toHer) return res.status(200).json({ ok: true });
    if (!q) { await send(t, chatId, 'Ask me anything about Dash — or /human-support to reach the team.', msg.message_id, thread); return res.status(200).json({ ok: true }); }
    /* no lookup of an address sent on Telegram (design/dasha-governance-agent.md feature 6): the web chat takes them */
    if (found && found.address) { await send(t, chatId, isGroup ? ADDRESS_GROUP : ADDRESS_PRIVATE, msg.message_id, thread); return res.status(200).json({ ok: true }); }

    const context = [];
    /* her earlier message is read by the guard too before it goes to the model as hers (door-16) */
    const before = toHer && msg.reply_to_message.text ? guard.scan(String(msg.reply_to_message.text)) : null;
    if (before && !(before.key || before.phrase || before.signature || before.line)) context.push({ role: 'assistant', content: String(msg.reply_to_message.text).slice(0, 3000) });
    context.push({ role: 'user', content: q.slice(0, 6000) });

    if (!uname) return res.status(200).json({ ok: true });   /* not a real bot: nothing is spent on it */
    if (tgLimited('c' + chatId, CHAT_PER_HOUR) || tgLimited('b' + String(t).split(':')[0], BOT_PER_HOUR)) {
      /* said once an hour in a chat, then quiet */
      if (!tgLimited('n' + chatId, 1)) await send(t, chatId, 'That is a lot of questions for one hour. I will answer again shortly. A person is at ' + HUMAN_LINK, msg.message_id, thread);
      return res.status(200).json({ ok: true });
    }
    await typing(t, chatId, thread);
    const out = await askDasha(context, { surface: 'telegram', maxTokens: 2400 });
    await send(t, chatId, out.error ? out.error : out.reply, msg.message_id, thread);
  } catch (e) { /* never bounce Telegram */ }
  return res.status(200).json({ ok: true });
};
