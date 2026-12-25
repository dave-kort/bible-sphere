// The ready-made plans, beside the ones in extra.js and yearplans.js. Each is only a list of references, worked out here
// from the Bible's own books and chapters, so nobody else's plan is copied. The one exception says where it's from.
// readyplans.mjs in the tests checks every reference and that each plan covers exactly what it says.

const PRAYER = ['1-5 6-8', '9-11 12-14', '15-17 18', '19-21 22-23', '24-26 27-29', '30-31 32-34', '35-36 37', '38-40 41-43', '44-46 47-49', '50-52 53-55', '56-58 59-61', '62-64 65-67', '68 69-70', '71-72 73-74', '75-77 78', '79-81 82-85', '86-88 89', '90-92 93-94', '95-97 98-101', '102-103 104', '105 106', '107 108-109', '110-113 114-115', '116-118 119:1-32', '119:33-72 119:73-104', '119:105-144 119:145-176', '120-125 126-131', '132-135 136-138', '139-140 141-143', '144-146 147-150'];

export const GROUPS = [
  ['The whole Bible', 'four year chron mcheyne weekdays both months6 months3 years2'],
  ['Jesus', 'gospels matthew mark luke john sermon birth lastdays'],
  ['The New Testament', 'nt90 nt30 ntweekdays acts paul romans letters revelation'],
  ['Psalms and wisdom', 'psalms prayerbook psalmday psalm119 proverbs wisdom'],
  ['The Old Testament', 'ot365 genesis exodus moses history prophets isaiah twelve'],
];

// id: name, a line about it, days, what it holds. 'each' is a chapter a day, 'even' shares the chapters out by length
const LIST = {
  weekdays: ['The whole Bible in a year, on weekdays', 'Monday to Friday, with weekends to rest or catch up', 260, { even: 'Genesis-Revelation' }, 62],
  both: ['Old and New Testament together, on weekdays', 'One New Testament chapter and a few from the Old', 260, { even: 'Genesis-Malachi', each: 'Matthew-Revelation' }, 62],
  months6: ['The whole Bible in six months', 'About six or seven chapters a day', 182, { even: 'Genesis-Revelation' }],
  months3: ['The whole Bible in three months', 'About 13 chapters a day', 90, { even: 'Genesis-Revelation' }],
  years2: ['The whole Bible in two years', 'One or two chapters most days', 730, { even: 'Genesis-Revelation' }],
  matthew: ['Matthew, a chapter a day', 'Four weeks', 28, { each: 'Matthew' }],
  mark: ['Mark, a chapter a day', 'The shortest Gospel', 16, { each: 'Mark' }],
  luke: ['Luke, a chapter a day', 'A good one for December, ending on Christmas Eve', 24, { each: 'Luke' }],
  john: ['John, a chapter a day', 'Three weeks', 21, { each: 'John' }],
  sermon: ['The Sermon on the Mount in a week', 'Matthew 5 to 7', 7, { days: 'Matthew 5:1-16|Matthew 5:17-32|Matthew 5:33-48|Matthew 6:1-18|Matthew 6:19-34|Matthew 7:1-14|Matthew 7:15-29' }],
  birth: ['The Christmas story in a week', 'Matthew 1 and 2, Luke 1 and 2', 7, { days: 'Luke 1:1-25|Luke 1:26-56|Luke 1:57-80|Matthew 1|Luke 2:1-20|Matthew 2|Luke 2:21-52' }],
  lastdays: ['To the cross and the empty tomb', 'Mark 11 to 16 in a week', 7, { days: 'Mark 11|Mark 12|Mark 13|Mark 14:1-31|Mark 14:32-72|Mark 15|Mark 16' }],
  nt30: ['New Testament in 30 days', 'About nine chapters a day', 30, { even: 'Matthew-Revelation' }],
  ntweekdays: ['New Testament in a year, on weekdays', 'One chapter a day, Monday to Friday', 260, { each: 'Matthew-Revelation' }, 62],
  acts: ['Acts, a chapter a day', 'How the church began, in four weeks', 28, { each: 'Acts' }],
  paul: ['Paul’s letters in a month', 'Romans to Philemon', 30, { even: 'Romans-Philemon' }],
  romans: ['Romans, a chapter a day', 'Sixteen days', 16, { each: 'Romans' }],
  letters: ['Hebrews to Jude in two weeks', 'The letters after Paul’s', 14, { even: 'Hebrews-Jude' }],
  revelation: ['Revelation, a chapter a day', 'Twenty-two days', 22, { each: 'Revelation' }],
  prayerbook: ['Psalms morning and evening, in a month', 'The Book of Common Prayer’s way through all 150', 30, { days: PRAYER.map(d => d.split(' ').map(r => 'Psalms ' + r).join('; ')).join('|') }],
  psalmday: ['A psalm a day', 'All 150, about five months', 150, { each: 'Psalms' }],
  psalm119: ['Psalm 119, a stanza a day', 'Eight verses a day, for 22 days', 22, { days: Array.from({ length: 22 }, (_, k) => `Psalms 119:${k * 8 + 1}-${k * 8 + 8}`).join('|') }],
  proverbs: ['Proverbs in a month', 'A chapter for every date, the 1st to the 31st', 31, { each: 'Proverbs' }],
  wisdom: ['Wisdom books in a month', 'Job, Proverbs, Ecclesiastes and Song of Solomon', 31, { even: 'Job, Proverbs-Song of Solomon' }],
  ot365: ['Old Testament in a year', 'About two or three chapters a day', 365, { even: 'Genesis-Malachi' }],
  genesis: ['Genesis, a chapter a day', 'Fifty days', 50, { each: 'Genesis' }],
  exodus: ['Exodus, a chapter a day', 'Forty days', 40, { each: 'Exodus' }],
  moses: ['The five books of Moses in two months', 'Genesis to Deuteronomy', 60, { even: 'Genesis-Deuteronomy' }],
  history: ['Joshua to Esther in three months', 'The history of Israel', 90, { even: 'Joshua-Esther' }],
  prophets: ['The prophets in three months', 'Isaiah to Malachi', 90, { even: 'Isaiah-Malachi' }],
  isaiah: ['Isaiah in a month', 'One to three chapters a day', 30, { even: 'Isaiah' }],
  twelve: ['The twelve shorter prophets in three weeks', 'Hosea to Malachi', 21, { even: 'Hosea-Malachi' }],
};

const OURS = 'Made for Bible Sphere from the Bible’s own books and chapters. Free for anyone to use.';
export const FROM = {
  chron: 'Bible Sphere’s own order: each chapter where it most likely belongs in time, worked out from public domain reference books. Free for anyone to use.',
  mcheyne: 'Robert Murray M’Cheyne made this plan for his church in Dundee in 1842. It’s in the public domain.',
  prayerbook: 'The Book of Common Prayer has long shared out the psalms this way. Taken from the American edition of 1928, now in the public domain.',
};
export const fromWhere = id => FROM[id] || OURS;

export function readyPlans({ BOOKS, CH, bookCh }) {
  const no = n => { const b = BOOKS.indexOf(n); if (b < 0) throw new Error('No book ' + n); return b; }, whole = ci => [CH[ci].s, CH[ci].s + CH[ci].n - 1];
  const chapters = t => t.split(', ').flatMap(x => { const [a, z = a] = x.split('-').map(no), out = []; for (let b = a; b <= z; b++) out.push(...bookCh[b]); return out; });
  // shares chapters out so that every day has about the same number of verses, and none is left empty
  function even(list, days) {
    const out = [], tot = list.reduce((s, ci) => s + CH[ci].n, 0); let acc = 0, k = 0;
    for (let d = 0; d < days; d++) {
      const day = [], goal = tot * (d + 1) / days;
      while (k < list.length && list.length - k > days - 1 - d && (!day.length || acc + CH[list[k]].n / 2 <= goal)) { day.push(list[k]); acc += CH[list[k++]].n; }
      out.push(day);
    }
    out.at(-1).push(...list.slice(k)); return out;
  }
  function one(t) {
    const m = t.match(/^(.+?) (\d+)(?::(\d+)-(\d+)|-(\d+))?$/), b = no(m[1]), c = CH[bookCh[b][m[2] - 1]]; if (!c || +m[4] > c.n) throw new Error('No ' + t);
    return m[3] ? [c.s + +m[3] - 1, c.s + +m[4] - 1] : [c.s, whole(bookCh[b][(m[5] || m[2]) - 1])[1]];
  }
  const make = (n, s) => {
    if (s.days) return s.days.split('|').map(d => ({ r: d.split('; ').map(one) }));
    const a = s.even ? even(chapters(s.even), n) : null, e = s.each ? chapters(s.each) : null;
    return Array.from({ length: n }, (_, k) => ({ r: [...(a ? a[k] : []), ...(e ? [e[k]] : [])].map(whole) }));
  };
  const out = {}; for (const [id, [n, sub, days, spec, wk]] of Object.entries(LIST)) { let had; out[id] = { n, sub, days, ...(wk ? { wk } : {}), whole: !spec.days, get list() { return had ||= make(days, spec); } }; }
  return out;
}
