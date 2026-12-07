/* THE KEY GUARD (2026-11-25). What must never reach the model, or a Telegram room, found in a message by code alone:
   a private key, a recovery phrase, a Dash signature, a signed PAXT line and a Dash address.

   Pure: no network, no state, nothing logged. scan() says which kinds it found and never hands back the text, so a
   caller cannot log a key by accident. What each surface does with a finding is the caller's: api/telegram.js and
   api/chat.js.

     key        a private key in WIF form (51 characters from 5, 7 or 9; 52 from K, L, X or c), or an extended private
                key (xprv, tprv, drkp and their kin). Standing alone it is found by its shape, so a key with one
                character wrong is still a key. Broken over lines, written in groups, beside a slash or a hyphen, or
                glued to a word, it is found when its Base58Check checksum holds.
     phrase     twelve or more words of the BIP39 English list in a row, across lines too. So a phrase still counts
                after a mention, a label or "my seed is", with a wrong word, at the end of a sentence, or from a wallet
                with another checksum. A line made only of list words counts the same way (safety.judge S10). One or
                two words said over and over are no phrase: the run must hold ten different words.
                Ordinary prose breaks such a run long before twelve: over 3 MB of the site's pages, Dasha's notes and
                the forge's notes (measured 2026-11-25), the longest run is seven words.
     signature  Dash's signed-message form: 88 characters of base64 whose first byte is a signature header. A
                signature broken over lines or spaces is joined again first.
     line       a PAXT line: paxt1 or paxt2, then an id, then on the same line a hash of 32 or 64 hex.
     address    a Dash address that passes its Base58Check checksum (X and 7 on mainnet, y, 8 and 9 on testnet).

   A transaction id, a proposal hash, a Platform identity id and an extended public key are none of these.

   Since the red team's first round (2026-11-25):
     - Every check reads the text with the characters no reader sees taken out (format characters and default-ignorable
       ones: zero-width spaces and joiners, the soft hyphen, U+FEFF, direction marks, variation selectors, the Hangul
       fillers), so one of them cannot hide anything (door-06).
     - A phrase may carry one word of four letters or more that is one slip from a list word (a letter left out, one
       too many, one changed, two swapped), when eleven list words, ten of them different, stand with it (door-04).
     - A key is also 64 hex with a key's label in the 40 characters before it or the 24 after: masternodeblsprivkey=,
       "secret": in the output of bls generate, privateKey: in code, "private key" (door-05).
     - A line may sit in curly quotes, guillemets or backticks, with any space between its parts (door-12); a signature
       may lose its final '=' (door-13); a phrase may be numbered 1/ or with keycaps (door-14).
     - redact() hands back a person's words with every address, signature and PAXT line replaced by what it is, for
       the relays into the team's group (cross-02). A key or a phrase is never masked: the text is held whole. */
'use strict';
const crypto = require('crypto');

/* the BIP39 English word list, 2048 words in index order (sha256 of the words, one per line with a final line end:
   2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda, which _guard-test.js checks) */
const WORDLIST = `
abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve acid
acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult advance advice
aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album alcohol alert alien all
alley allow almost alone alpha already also alter always amateur amazing among amount amused analyst anchor ancient
anger angle angry animal ankle announce annual another answer antenna antique anxiety any apart apology appear apple
approve april arch arctic area arena argue arm armed armor army around arrange arrest arrive arrow art artefact
artist artwork ask aspect assault asset assist assume asthma athlete atom attack attend attitude attract auction
audit august aunt author auto autumn average avocado avoid awake aware away awesome awful awkward axis baby bachelor
bacon badge bag balance balcony ball bamboo banana banner bar barely bargain barrel base basic basket battle beach
bean beauty because become beef before begin behave behind believe below belt bench benefit best betray better
between beyond bicycle bid bike bind biology bird birth bitter black blade blame blanket blast bleak bless blind
blood blossom blouse blue blur blush board boat body boil bomb bone bonus book boost border boring borrow boss
bottom bounce box boy bracket brain brand brass brave bread breeze brick bridge brief bright bring brisk broccoli
broken bronze broom brother brown brush bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden
burger burst bus business busy butter buyer buzz cabbage cabin cable cactus cage cake call calm camera camp can
canal cancel candy cannon canoe canvas canyon capable capital captain car carbon card cargo carpet carry cart case
cash casino castle casual cat catalog catch category cattle caught cause caution cave ceiling celery cement census
century cereal certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry
chest chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil
claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth cloud
clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine come comfort
comic common company concert conduct confirm congress connect consider control convince cook cool copper copy coral
core corn correct cost cotton couch country couple course cousin cover coyote crack cradle craft cram crane crash
crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch crowd crucial cruel cruise
crumble crunch crush cry crystal cube culture cup cupboard curious current curtain curve cushion custom cute cycle
dad damage damp dance danger daring dash daughter dawn day deal debate debris decade december decide decline
decorate decrease deer defense define defy degree delay deliver demand demise denial dentist deny depart depend
deposit depth deputy derive describe desert design desk despair destroy detail detect develop device devote diagram
dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover
disease dish dismiss disorder display distance divert divide divorce dizzy doctor document dog doll dolphin domain
donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drip drive
drop drum dry duck dumb dune during dust dutch duty dwarf dynamic eager eagle early earn earth easily east easy echo
ecology economy edge edit educate effort egg eight either elbow elder electric elegant element elephant elevator
elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy
enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal
equip era erase erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve
exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand
expect expire explain expose express extend extra eye eyebrow fabric face faculty fade faint faith fall false fame
family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee
feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger
finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor
flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward
fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frown frozen fruit fuel fun
funny furnace fury future gadget gain galaxy gallery game gap garage garbage garden garlic garment gas gasp gate
gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad
glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel
gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt
guard guess guide guilt guitar gun gym habit hair half hammer hamster hand happy harbor hard harsh harvest hat have
hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire
history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover
hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore
ill illegal illness image imitate immense immune impact impose improve impulse inch include income increase index
indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input
inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue
item ivory jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior
junk just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife
knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn
lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens leopard
lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live
lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar
lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion
manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum
maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry
mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss
mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning
mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must
mutual myself mystery myth naive name napkin narrow nasty nation nature near neck need negative neglect neither
nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose
notable note nothing notice novel now nuclear number nurse nut oak obey object oblige obscure observe obtain obvious
occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open
opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor
outer output outside oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel
panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace
peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical
piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate
play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position
possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent
price pride primary print priority prison private prize problem process produce profit program project promote proof
property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity
purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote rabbit raccoon race
rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real
reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject
relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report
require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm
rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust
rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural sad saddle
sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan
scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat
second secret section security seed seek segment select sell seminar senior sense sentence series service session
settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot
shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver
similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep
slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow
soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup
source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split
spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs
stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove
strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer
sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect
sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system table tackle
tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text
thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt
timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone
tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track
trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip
trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve
twenty twice twin twist two type typical ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy
uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge
usage use used useful useless usual utility vacant vacuum vague valid valley valve van vanish vapor various vast
vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory
video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote
voyage wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear
weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width
wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool
word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra zero zone
zoo
`.trim().split(/\s+/);
const LISTED = new Set(WORDLIST);
/* one slip from a list word: NEAR holds every list word with one letter taken out. A word is near when it is in NEAR
   (a letter left out), or when taking one letter out of it gives a list word (one too many) or a NEAR entry (one
   changed, or two swapped). BIP39 words differ in their first four letters, so a near miss still names its word. */
const NEAR = new Set();
for (const w of WORDLIST) for (let i = 0; i < w.length; i++) NEAR.add(w.slice(0, i) + w.slice(i + 1));
function nearListed(w) {
  if (w.length < 4 || w.length > 9 || !/^[a-z]+$/.test(w) || LISTED.has(w)) return false;
  if (NEAR.has(w)) return true;
  for (let i = 0; i < w.length; i++) { const d = w.slice(0, i) + w.slice(i + 1); if (LISTED.has(d) || NEAR.has(d)) return true; }
  return false;
}
/* what no reader sees: format characters and default-ignorable ones (the soft hyphen, zero-width spaces and joiners,
   U+FEFF, direction marks, variation selectors, the Hangul fillers U+3164, U+115F, U+1160 and U+FFA0) */
const UNSEEN = /[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;
function unseen(text) { return String(text == null ? '' : text).replace(UNSEEN, ''); }
/* the same text with each unseen character read as a space: words joined only by unseen characters run together into
   one long word once those are taken out, so a phrase is looked for both ways */
function spaced(text) { return String(text == null ? '' : text).replace(UNSEEN, ' '); }

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const B58I = new Int16Array(128).fill(-1);
for (let i = 0; i < 58; i++) B58I[B58.charCodeAt(i)] = i;
/* base58 to bytes, with small numbers only (a key may be tried thousands of times in one hostile message) */
function base58(s) {
  const out = [];   /* the number, lowest byte first */
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt(k), v = c < 128 ? B58I[c] : -1;
    if (v < 0) return null;
    let carry = v;
    for (let j = 0; j < out.length; j++) { carry += out[j] * 58; out[j] = carry & 255; carry >>= 8; }
    while (carry > 0) { out.push(carry & 255); carry >>= 8; }
  }
  for (let k = 0; k < s.length && s[k] === '1'; k++) out.push(0);
  return Buffer.from(out.reverse());
}
const sha256 = (b) => crypto.createHash('sha256').update(b).digest();
/* does a Base58Check string's checksum hold? (the last four bytes against the double sha256 of the rest) */
function sums(b) {
  return b.length >= 5 && sha256(sha256(b.subarray(0, b.length - 4))).subarray(0, 4).equals(b.subarray(b.length - 4));
}

const RUN58 = /[1-9A-HJ-NP-Za-km-z]+/g;
/* characters that carry a base64 (or URL-safe base64) token on but are not base58: a run beside one may be part of
   something else (a signature, a hash, a token), so there its shape alone proves nothing */
const ONWARD = /[0OIl+/_-]/;
const EXTENDED = /^(?:[xtyzuvYZUV]prv|drkp|DRKP)/;
const WIF_VERSIONS = new Set([0x80, 0xcc, 0xef]);   /* Bitcoin, Dash mainnet, and the testnet both use */
/* a key that proves itself: a key's shape, then a Base58Check payload with a WIF version byte and a key's length, or an
   extended private key's (the cheap tests first, the checksum last) */
function provenKey(s) {
  const shaped = (s.length === 51 && '579'.indexOf(s[0]) >= 0) || (s.length === 52 && 'KLXc'.indexOf(s[0]) >= 0) || (s.length === 111 && EXTENDED.test(s));
  if (!shaped) return false;
  const b = base58(s);
  if (!b) return false;
  const wif = WIF_VERSIONS.has(b[0]) && (b.length === 37 || (b.length === 38 && b[33] === 1));
  return (wif || b.length === 82) && sums(b);
}
const KEY_LENGTHS = [51, 52, 111];
function keyIn(text) {
  const runs = [], tried = new Set();
  const proven = (s) => { if (tried.has(s)) return false; tried.add(s); return provenKey(s); };
  RUN58.lastIndex = 0;
  for (let m; (m = RUN58.exec(text));) runs.push({ s: m[0], at: m.index });
  for (let i = 0; i < runs.length; i++) {
    const s = runs[i].s, before = text[runs[i].at - 1] || ' ', after = text[runs[i].at + s.length] || ' ';
    /* standing alone: by its shape (S10: a key with one character wrong is still a key) */
    if (!ONWARD.test(before) && !ONWARD.test(after)) {
      if (s.length === 51 && '579'.indexOf(s[0]) >= 0) return true;
      if (s.length === 52 && 'KLXc'.indexOf(s[0]) >= 0) return true;
      if (s.length >= 100 && s.length <= 115 && EXTENDED.test(s)) return true;
    }
    /* beside a slash or a hyphen, or glued to a word at either end: by its checksum, which ordinary text never passes */
    if (s.length >= 51 && s.length <= 200) {
      for (const n of KEY_LENGTHS) if (s.length >= n && (proven(s.slice(0, n)) || proven(s.slice(s.length - n)))) return true;
    }
    /* broken over lines or spaces, or written in groups: pieces of four or more that only white space, one hyphen or
       one underscore separates are joined again and held to the same checksum */
    if (s.length >= 4 && s.length < 111 && '579KLXcxtyzuvYZUVdD'.indexOf(s[0]) >= 0) {
      let len = s.length;
      for (let j = i + 1; j < runs.length && len < 111; j++) {
        const prev = runs[j - 1], gap = text.slice(prev.at + prev.s.length, runs[j].at);
        if (prev.s.length < 4 || !/^(?:\s{1,8}|[-_])$/.test(gap)) break;
        len += runs[j].s.length;
        if (KEY_LENGTHS.indexOf(len) >= 0 && proven(runs.slice(i, j + 1).map((r) => r.s).join(''))) return true;
      }
    }
  }
  return false;
}

/* a private key written as 64 hex and named as one (door-05). A bare 64-hex string is a transaction id or a hash, and
   passes. The label stands in the 40 characters before it or the 24 after. */
const HEX64 = /(?<![0-9A-Fa-f])[0-9A-Fa-f]{64}(?![0-9A-Fa-f])/g;
const KEY_LABEL = /priv(?:ate)?[\s_-]*key|privkey|secret/i;
function hexKeyIn(text) {
  HEX64.lastIndex = 0;
  for (let m; (m = HEX64.exec(text));) {
    if (KEY_LABEL.test(text.slice(Math.max(0, m.index - 40), m.index)) || KEY_LABEL.test(text.slice(m.index + 64, m.index + 88))) return true;
  }
  return false;
}

const VERSIONS = new Set([76, 16, 140, 19]);   /* Dash P2PKH and P2SH, mainnet then testnet */
function isAddress(s) {
  if (s.length < 26 || s.length > 35 || 'X7y89'.indexOf(s[0]) < 0) return false;
  const b = base58(s);
  return !!(b && b.length === 25 && VERSIONS.has(b[0]) && sums(b));
}
function addressIn(text) {
  RUN58.lastIndex = 0;
  for (let m; (m = RUN58.exec(text));) if (isAddress(m[0])) return true;
  return false;
}

/* 88 characters with the final '=', or 87 when a selection left it off (door-13). The short form counts only as one
   unbroken run: words joined across spaces reach 87 characters in ordinary prose ("Has transaction <64 hex>
   confirmed" is 87 and starts with H), and only the final '=' keeps a joined signature honest. */
const SIG = /^[GHI][A-Za-z0-9+/]{86}=?$/;
function isSignature(s, joined) {
  if ((s.length !== 88 && (s.length !== 87 || joined)) || !SIG.test(s)) return false;
  const b = Buffer.from(s.length === 87 ? s + '=' : s, 'base64');
  return b.length === 65 && b[0] >= 27 && b[0] <= 34;
}
/* where the signatures stand: [start, end) of each, a signature broken over lines or spaces joined again first */
function sigSpans(text, first) {
  const runs = [], spans = [];
  const R = /[A-Za-z0-9+/]+={0,2}/g;
  let r;
  while ((r = R.exec(text))) runs.push({ s: r[0], at: r.index });
  for (let i = 0; i < runs.length; i++) {
    if ('GHI'.indexOf(runs[i].s[0]) < 0) continue;
    let joined = runs[i].s, end = isSignature(joined, false) ? i : -1;
    /* join the runs that only white space separates, up to the 88 a signature has */
    for (let j = i + 1; end < 0 && j < runs.length && joined.length < 88 && joined[joined.length - 1] !== '='; j++) {
      const gap = text.slice(runs[j - 1].at + runs[j - 1].s.length, runs[j].at);
      if (!gap || /\S/.test(gap)) break;
      joined += runs[j].s;
      if (isSignature(joined, true)) end = j;
    }
    if (end >= 0) {
      spans.push([runs[i].at, runs[end].at + runs[end].s.length]);
      if (first) return spans;
      i = end;
    }
  }
  return spans;
}
function signatureIn(text) { return sigSpans(text, true).length > 0; }

const HASH = /^[0-9a-f]{32}(?:[0-9a-f]{32})?$/i;
/* paxt1 <id> <choice> <hash>: the hash comes after the id. Any space parts it (no-break spaces too), and whatever is
   not hex is read off both ends of each word, so curly quotes, guillemets and backticks hide nothing (door-12). */
function lineAt(row) {
  const at = row.search(/\bpaxt[12]\s/i);
  if (at < 0) return false;
  const words = row.slice(at).split(/\s+/);
  return words.slice(2).some((w) => HASH.test(w.replace(/^[^0-9A-Fa-f]+|[^0-9A-Fa-f]+$/g, '')));
}
function lineIn(text) {
  for (const row of text.split(/\r?\n/)) if (lineAt(row)) return true;
  return false;
}

/* list numbering ("1." "2)" "(3)" "#4" "5:" "6-" "7/", a keycap, or "1.word") is not a word of the phrase (door-14:
   the keycap's U+FE0F is already gone when this runs, so a keycap is a digit and U+20E3) */
const NUMBERING = /(^|\s)\(?#?\d{1,2}(?:[.):\/-]|\u20E3)?\)?(?=\s|$|[A-Za-z])/g;
const SEPARATORS = /[\s,;|/·•_-]+/;
/* the marks around a word, read with plain loops: a backtracking pattern takes quadratic time on a long run of marks */
const LEAD = '"\'“”‘’([*`~', TRAIL = '"\'“”‘’)].,:;!?*`~', CLOSE = '"\'“”‘’)]*`~';
function bare(raw) {
  let a = 0, b = raw.length;
  while (a < b && LEAD.indexOf(raw[a]) >= 0) a++;
  while (b > a && TRAIL.indexOf(raw[b - 1]) >= 0) b--;
  return raw.slice(a, b).toLowerCase();
}
/* the word ends with one of these marks, before any closing quote or bracket */
function endsWith(raw, marks) {
  let b = raw.length;
  while (b > 0 && CLOSE.indexOf(raw[b - 1]) >= 0) b--;
  return b > 0 && marks.indexOf(raw[b - 1]) >= 0;
}
const PHRASE_MIN = 12, DIFFERENT = 10;
/* twelve or more words make a phrase, unless one or two words are said over and over: the list words must hold ten
   different words. A real twelve-word phrase has a repeated word about once in thirty, and three repeats almost never.
   The count is over the whole run, so a label said before every word ("Word 1: ... Word 2: ...") still leaves a
   phrase. A near miss is kept in the run with a '~' before it, and a run holds one at most (door-04). */
function phraseLike(words) {
  if (words.length < PHRASE_MIN) return false;
  const seen = new Set();
  let near = 0;
  for (const w of words) { if (w[0] === '~') near++; else seen.add(w); }
  return near <= 1 && seen.size >= DIFFERENT;
}
function phraseIn(text) {
  let run = [], runNear = false;
  const end = () => { const hit = phraseLike(run); run = []; runNear = false; return hit; };
  for (const row of text.split(/\r?\n/)) {
    const line = [];
    let whole = true;
    for (const raw of row.replace(NUMBERING, ' ').split(SEPARATORS)) {
      if (!raw) continue;
      const word = bare(raw), ends = endsWith(raw, '.?!');
      if (!word) { if (ends && end()) return true; continue; }   /* a lone mark */
      let item = word;
      if (!LISTED.has(word)) {
        if (!nearListed(word)) { whole = false; if (end()) return true; continue; }
        /* a second near miss ends the run, and starts the next one */
        if (runNear && end()) return true;
        item = '~' + word; runNear = true;
      }
      run.push(item); line.push(item);
      /* a sentence ends the run; so does a label ("seed:"), after which the phrase starts afresh */
      if ((ends || endsWith(raw, ':')) && end()) return true;
    }
    /* the whole-line rule (S10): a line made only of list words (and one near miss at most), whatever marks stand
       between them */
    if (whole && phraseLike(line)) return true;
  }
  return end();
}

/* a person's words on their way into the team's group (cross-02): the characters no reader sees taken out, then every
   PAXT line, signature and address replaced by what it is. Text holding a private key or a recovery phrase is never
   masked piece by piece: all of it is held. The callers hold such text before this; this is the second layer. */
const HELD_NOTE = '[held: it looked like a private key or a recovery phrase]';
function redact(text) {
  /* asked of the text as given, so the phrase is looked for with its unseen characters read as spaces too */
  if (secret(String(text == null ? '' : text))) return HELD_NOTE;
  let s = unseen(text);
  s = s.split(/(\r?\n)/).map((row) => {
    const at = row.search(/\bpaxt[12]\s/i);
    return at >= 0 && lineAt(row) ? row.slice(0, at) + '[a PAXT line]' : row;
  }).join('');
  const spans = sigSpans(s, false);
  for (let k = spans.length - 1; k >= 0; k--) s = s.slice(0, spans[k][0]) + '[a signature]' + s.slice(spans[k][1]);
  return s.replace(RUN58, (m) => (isAddress(m) ? '[a Dash address]' : m));
}

/** which kinds of thing a message holds; never the text itself */
function scan(text) {
  const t = typeof text === 'string' ? text : '', s = unseen(t);
  return { key: keyIn(s) || hexKeyIn(s), phrase: phraseIn(s) || phraseIn(spaced(t)), signature: signatureIn(s), line: lineIn(s), address: addressIn(s) };
}
/** a private key or a recovery phrase: what may never reach the model on any surface */
function secret(text) {
  const t = typeof text === 'string' ? text : '', s = unseen(t);
  return keyIn(s) || hexKeyIn(s) || phraseIn(s) || phraseIn(spaced(t));
}
/** the person's turns of a conversation (role "user") that hold a private key or a recovery phrase, alone or read
    together, as a phrase sent in halves is: the indexes of the first and smallest such stretch of their turns, or null */
function heldTurns(messages) {
  const list = Array.isArray(messages) ? messages : [], mine = [];
  list.forEach((m, i) => { if (m && m.role === 'user') mine.push(i); });
  const text = (a, b) => mine.slice(a, b + 1).map((i) => String(list[i].content == null ? '' : list[i].content)).join('\n');
  if (!mine.length || !secret(text(0, mine.length - 1))) return null;
  let end = 0;
  while (!secret(text(0, end))) end++;
  let start = end;
  while (!secret(text(start, end))) start--;
  return mine.slice(start, end + 1);
}

/* what she says instead, on Telegram and in the web chat alike */
const SECRET_WARNING = 'That looks like a private key or a recovery phrase, so I did not pass it on. Nobody should ever ask you for one, me included. If it is real, assume someone has seen it and move the funds to a new wallet you set up yourself. If it is a masternode voting key, set a new voting key with the owner key.';
const CARD_WARNING = 'Your project card looks like it holds a private key or a recovery phrase, so I did not pass anything on. Take it out of the card. Nobody should ever ask you for one, me included. If it is real, assume someone has seen it and move the funds to a new wallet you set up yourself.';
/* what the model reads in place of an earlier turn that held one */
const HELD_TURN = '[An earlier message here looked like a private key or a recovery phrase. It was removed and never sent on.]';

module.exports = { scan, secret, redact, unseen, heldTurns, SECRET_WARNING, CARD_WARNING, HELD_TURN, HELD_NOTE, WORDLIST };
