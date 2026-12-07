/* EXAMPLE. Every deployment keeps its own api/_ours.js. The Dash Support Team's own copy is not in this
   repository. Here OURS and OUR_NAME match nothing and OUR_HASHES is empty, so no proposal is marked as
   yours until you set them for your own team.

   Arbitrum AIP-1's lesson: the account announcing a vote must never quietly be its beneficiary.
   Every automated post that names a proposal of ours (the watch, the editor, the digest) marks it
   and carries the disclosure, no opinion post is ever fed it, and her governance tool marks it in
   the data she reads. This is the one definition. No requires here, so anything can load it.

   A proposal is the team's own by its chain name (the name the proposal was submitted under, which starts with
   DashSupport or DashSupportTeam, in any spacing, and then no other letter), or by a hash pinned here once it is on
   the chain. Never by its title: a title is
   anyone's words, and "Not affiliated with DashSupport: merchant fund" is not ours (red team RT-dasha-07; the site's
   ballot and the watch picked a stranger's proposal the same way). OURS still finds the team's names in text. */
const OURS = /(?!)/;   /* matches nothing. For a team called Example Builders: /example[\s_-]*builders/i */
const OUR_NAME = /(?!)/;   /* matches nothing. For Example Builders: /^example[\s_-]*builders(?![a-z])/i */
const OUR_HASHES = new Set([]);   /* the team's proposal hashes, lower case, added once each is on the chain */
function isOurs(p) { return !!p && (OUR_NAME.test(String(p.name || '').trim()) || OUR_HASHES.has(String(p.hash || '').toLowerCase())); }
/* a proposal whose title names the team but which is not the team's: said beside it, so no one takes it for ours */
function namesUsFalsely(p) { return !!p && !isOurs(p) && OURS.test(String(p.title || '') + ' ' + String(p.name || '')); }
function ourTag(p) { return isOurs(p) ? ' (ours)' : ''; }
const DISCLOSURE = 'Disclosure: this is our own team\'s proposal. I report it exactly as I report any other and take no position on it.';
const DISCLOSE_LIST = 'Disclosure: the one marked (ours) is our own team\'s proposal. I report it exactly as I report any other and take no position on it.';

module.exports = { OURS, OUR_NAME, OUR_HASHES, isOurs, namesUsFalsely, ourTag, DISCLOSURE, DISCLOSE_LIST };
