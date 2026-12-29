export const APB_KINDS = ['writing', 'code', 'plan', 'analysis', 'research', 'design', 'general'];

export const APB_KIND_LABELS = {
  writing: 'Writing',
  code: 'Code',
  plan: 'Plan',
  analysis: 'Analysis',
  research: 'Research',
  design: 'Design',
  general: 'General',
};

// Scored lists. `general` is deliberately absent: it is the fallback,
// never a winner on its own merits, and apbScoreKinds pins it to 0.
//
// Spelling variants are listed separately on purpose. Matching is
// word-boundary anchored, so "brand" does NOT match "branding" and
// "analyse" does NOT match "analysis" — each form has to be present.
export const APB_KIND_KEYWORDS = {
  // Bare "script", "fix", "build" and "page" are deliberately absent: a
  // video script, fixing a CV, building a meal plan and a landing page are
  // not code jobs. The qualified phrases below carry the signal instead.
  writing: [
    'write', 'writing', 'blog', 'post', 'article', 'essay', 'copy',
    'newsletter', 'email', 'caption', 'story', 'headline',
    'tagline', 'bio', 'description', 'social', 'tweet',
    'press release', 'letter', 'draft', 'rewrite', 'proofread',
    'video script', 'youtube', 'podcast', 'speech', 'cv', 'resume',
    'cover letter', 'linkedin', 'product description',
  ],
  code: [
    'code', 'coding', 'bug', 'debug', 'function', 'api', 'endpoint',
    'database', 'query', 'sql', 'app', 'website', 'deploy', 'test',
    'refactor', 'error', 'css', 'html', 'javascript', 'typescript',
    'python', 'php', 'react', 'wordpress', 'plugin', 'repo',
    'component', 'crash', 'regex', 'python script', 'bash script',
    'shell script', 'apps script',
  ],
  plan: [
    'plan', 'roadmap', 'strategy', 'schedule', 'itinerary', 'steps',
    'launch', 'timeline', 'checklist', 'organise', 'organize',
    'prepare', 'agenda', 'process', 'workflow', 'milestones',
  ],
  analysis: [
    'analyse', 'analyze', 'analysis', 'compare', 'comparison',
    'evaluate', 'pros and cons', 'data', 'insights',
    'findings', 'assess', 'audit', 'spreadsheet', 'spreadsheets',
    'trends', 'metrics', 'benchmark',
  ],
  // A research brief often names the tech it is about ("research moving
  // our WordPress site to headless"), so these words win ties against code.
  research: [
    'research', 'researching', 'investigate', 'look into', 'looking into',
    'find out', 'benefits', 'drawbacks', 'downsides', 'report', 'pdf',
    'sources', 'citations', 'literature review',
  ],
  design: [
    'design', 'logo', 'layout', 'mockup', 'wireframe', 'branding',
    'brand', 'colour', 'color', 'font', 'typography', 'ui', 'ux',
    'poster', 'flyer', 'visual', 'illustration', 'icon', 'palette',
  ],
};

// Narrower vocabularies win ties. `writing` sits low because its list
// holds broad words ("page", "description", "copy") that would
// otherwise claim ties it has not earned. `research` sits first because a
// research brief names its subject, and that subject is often code.
export const APB_KIND_TIEBREAK = ['research', 'code', 'design', 'analysis', 'plan', 'writing', 'general'];

export function apbEscapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function apbScoreKinds(brief) {
  const text = String(brief == null ? '' : brief);
  const scores = { general: 0 };
  for (const kind of Object.keys(APB_KIND_KEYWORDS)) {
    let hits = 0;
    for (const word of APB_KIND_KEYWORDS[kind]) {
      if (new RegExp(`\\b${apbEscapeRegExp(word)}\\b`, 'i').test(text)) hits += 1;
    }
    scores[kind] = hits;
  }
  return scores;
}

// The words before the first of these name the thing being made
// ("a short bio" in "a short bio for my website"); the rest is its topic.
const APB_HEAD_END = /\b(?:for|about|on|to|in|of|with)\b/i;

export function apbBriefHead(brief) {
  const text = String(brief == null ? '' : brief);
  const end = text.search(APB_HEAD_END);
  return end === -1 ? text : text.slice(0, end);
}

export function apbDetectKind(brief) {
  const scores = apbScoreKinds(brief);
  let best = 'general';
  let bestScore = 0;
  // Walking the tie-break order with a strict `>` means the earliest
  // kind in that order wins any tie, because a later equal score never
  // displaces it.
  for (const kind of APB_KIND_TIEBREAK) {
    if (scores[kind] > bestScore) {
      best = kind;
      bestScore = scores[kind];
    }
  }
  if (bestScore === 0) return 'general';
  // A tie that `writing` shares goes to `writing` when the head names a
  // piece of writing and nothing from the other tied kinds: "a tweet about
  // our product launch" is a tweet, while "write a function" stays code.
  if (best !== 'writing' && scores.writing === bestScore) {
    const head = apbScoreKinds(apbBriefHead(brief));
    const rivals = APB_KIND_TIEBREAK.filter((k) => k !== 'writing' && scores[k] === bestScore);
    if (head.writing > 0 && rivals.every((k) => head[k] === 0)) return 'writing';
  }
  return best;
}

export const APB_TONE_WORDS = [
  'friendly', 'casual', 'formal', 'professional', 'playful', 'serious',
  'witty', 'warm', 'conversational', 'authoritative', 'punchy',
  'concise', 'technical', 'academic', 'humorous', 'upbeat',
  'empathetic', 'blunt', 'neutral', 'plain',
];

// Ordered most explicit first. The bare "for" is last so that a brief
// carrying a real cue is never beaten by an incidental "for".
export const APB_AUDIENCE_CUES = [
  'audience is', 'audience:', 'aimed at', 'targeted at', 'targeting', 'for',
];

// "a"/"an" lead purposes far more often than people: "for a wedding",
// "for a marketing job". The audience chip is there for the rest.
export const APB_AUDIENCE_REJECT = [
  'me', 'you', 'us', 'it', 'this', 'that', 'them', 'free', 'now',
  'example', 'instance', 'sure', 'once', 'a', 'an',
];

// A capture that opens on one of these is a time, not a group of people:
// "for Friday", "for next week", "for tonight".
export const APB_AUDIENCE_TIME_WORDS = [
  'today', 'tonight', 'tomorrow', 'next', 'this', 'last', 'weekend',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'christmas', 'easter',
];

// A count followed by one of these is a duration: "for 5 minutes", "for
// two hours". A count followed by anything else ("for 20 people") is kept.
const APB_DURATION_UNIT_RE = /^(?:seconds?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)$/i;
const APB_COUNT_RE = /^(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|few|couple)$/i;

// The audience ends where the topic begins: "for homeowners about choosing
// a plumber". "who" is not here, because "teachers who hate marking" is
// still describing the people.
export const APB_AUDIENCE_STOP_WORDS = [
  'about', 'on', 'explaining', 'covering', 'regarding', 'that', 'which',
  'so', 'because', 'to', 'with', 'using', 'by', 'due', 'before', 'for',
];

// A capture whose head noun is one of these names the thing being made or
// the occasion, not who it is for: "for my bakery", "for the homepage of my
// business", "for the week". It is rejected so a later "for" can still
// supply the real audience, or the chip still asks. People ("for my family",
// "for our customers") are never on this list. Platforms are where the
// piece goes ("a bio for LinkedIn"), not who reads it. "X" is left out: one
// letter is too easy to match by accident.
export const APB_AUDIENCE_THING_WORDS = [
  'website', 'site', 'homepage', 'page', 'blog', 'newsletter', 'podcast',
  'business', 'company', 'shop', 'bakery', 'cafe', 'restaurant', 'salon',
  'app', 'store', 'brand', 'product', 'project', 'event', 'wedding', 'party',
  'plugin', 'theme', 'extension', 'tool', 'software', 'saas', 'course', 'book',
  'ebook', 'channel', 'post', 'video', 'launch', 'campaign', 'portfolio', 'listing',
  'day', 'week', 'weekend', 'month', 'year',
  'linkedin', 'instagram', 'twitter', 'facebook', 'tiktok', 'youtube',
  'threads', 'pinterest', 'reddit', 'medium', 'substack',
];

// A capture that opens on an -ing word names a purpose, not people: "an app
// for tracking expenses", "a guide for getting started". These -ing words
// usually describe people instead ("for working parents"), so they are kept.
export const APB_AUDIENCE_PEOPLE_ING = [
  'working', 'aspiring', 'budding', 'existing', 'returning', 'incoming',
  'graduating', 'emerging', 'practicing', 'practising', 'visiting', 'aging',
  'ageing', 'struggling', 'expecting', 'grieving', 'recovering', 'retiring',
];

function apbIsPurposeGerund(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  return /^[a-z]{2,}ing$/.test(w) && !APB_AUDIENCE_PEOPLE_ING.includes(w);
}

function apbIsThingWord(word) {
  const w = word.toLowerCase().replace(/['\u2019]s$/, '').replace(/[^a-z]/g, '');
  if (APB_AUDIENCE_THING_WORDS.includes(w)) return true;
  if (w.endsWith('es') && APB_AUDIENCE_THING_WORDS.includes(w.slice(0, -2))) return true;
  return w.endsWith('s') && APB_AUDIENCE_THING_WORDS.includes(w.slice(0, -1));
}

// The head noun is the last word, or the word before "of" when there is one
// ("the homepage of my plumbing business" is a homepage).
function apbNamesAThing(words) {
  const of = words.findIndex((word, i) => i > 0 && word.toLowerCase() === 'of');
  if (of !== -1 && apbIsThingWord(words[of - 1])) return true;
  return apbIsThingWord(words[words.length - 1]);
}

// "in" is not a stop word, because "teens in high school" is an audience.
// It ends the audience only when it starts a count, a format or a language:
// "for my boss in 3 bullet points", "for my team in plain English".
const APB_IN_FORMAT_RE = /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|bullets?|bullet-points?|points?|words?|paragraphs?|sentences?|steps?|lines?|plain|simple|everyday|layman['\u2019]?s|english|spanish|french|german|italian|portuguese)$/i;

function apbInStartsFormat(words, i) {
  return words[i].toLowerCase() === 'in' && APB_IN_FORMAT_RE.test(words[i + 1] || '');
}

const APB_AGE_RE = /^(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)$/i;

// "to" usually starts the purpose ("for homeowners to read"), but it is part
// of the audience in an age range ("kids aged 6 to 8") and inside a "who"
// clause ("people who are new to investing").
function apbToInsideAudience(words, i) {
  if (words[i].toLowerCase() !== 'to') return false;
  if (APB_AGE_RE.test(words[i - 1]) && APB_AGE_RE.test(words[i + 1] || '')) return true;
  return words.slice(1, i).some((word) => word.toLowerCase() === 'who');
}

export function apbExtractAudience(brief) {
  const text = String(brief == null ? '' : brief);
  for (const cue of APB_AUDIENCE_CUES) {
    // Every occurrence of the cue is tried, not just the first. A brief can
    // easily say "write this for me ... for homeowners", where the first
    // capture is rejected filler and the second is the real audience.
    // Leading \b only: "audience:" ends in a colon, where a trailing \b would
    // not match. The \b before the cue is what stops "for" firing inside
    // "before".
    const pattern = new RegExp(`\\b${apbEscapeRegExp(cue)}\\s+([^,.;:]+)`, 'gi');
    let match;
    while ((match = pattern.exec(text)) !== null) {
      // With no punctuation between two occurrences of the same cue (e.g.
      // "for 2 weeks for my family"), the greedy capture swallows both. So
      // a rejected capture resumes the scan just past this cue rather than
      // past the whole capture, and the later cue still gets its turn.
      pattern.lastIndex = match.index + 1;
      const words = match[1].trim().split(/\s+/);
      const first = words[0].toLowerCase();
      if (APB_AUDIENCE_REJECT.includes(first)) continue;
      if (APB_AUDIENCE_TIME_WORDS.includes(first)) continue;
      if (apbIsPurposeGerund(first)) continue;
      if (APB_COUNT_RE.test(first) && APB_DURATION_UNIT_RE.test(words[1] || '')) continue;
      const stop = words.findIndex(
        (word, i) => i > 0 && ((APB_AUDIENCE_STOP_WORDS.includes(word.toLowerCase())
          && !apbToInsideAudience(words, i)) || apbInStartsFormat(words, i)),
      );
      const kept = stop === -1 ? words : words.slice(0, stop);
      if (apbNamesAThing(kept)) continue;
      // A "who" clause gets its own five words, so "people who are new to
      // investing" is not cut back to "people who are new".
      const who = kept.findIndex((word, i) => i > 0 && word.toLowerCase() === 'who');
      const phrase = kept.slice(0, who === -1 ? 5 : who + 6).join(' ').trim();
      if (phrase.length < 3) continue;
      return phrase;
    }
  }
  return '';
}

// A tone word the brief asks to avoid ("not too formal", "non-technical",
// "avoid sounding casual", "less formal") is not a tone to ask for. The
// negation has to sit in the same clause, separated from the word only by
// fillers like "too".
const APB_TONE_NEGATION_RE = new RegExp(
  '(?:\\bnon[-\\s]?'
  + '|\\b(?:not|never|no|less|avoid|avoiding|without|don[\'\u2019]?t|doesn[\'\u2019]?t|nothing)'
  + '(?:\\s+(?:too|overly|so|very|sound|sounding|seem|seeming|be|being|a|an|the|anything|remotely))*\\s+)$',
  'i',
);

function apbToneNegated(text, at) {
  const clause = text.slice(0, at).split(/[,.;:!?]/).pop();
  return APB_TONE_NEGATION_RE.test(clause);
}

export function apbExtractTone(brief) {
  const text = String(brief == null ? '' : brief);
  const found = [];
  for (const word of APB_TONE_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    let match;
    while ((match = re.exec(text))) {
      if (apbToneNegated(text, match.index)) continue;
      found.push({ word, at: match.index });
      break;
    }
  }
  found.sort((a, b) => a.at - b.at);
  return found.map((entry) => entry.word).join(', ');
}

// A limit typed before the number ("no more than 200 words") is part of
// the length: dropping it turns a ceiling into a target.
const APB_LENGTH_QUALIFIER = '(?:\\b(no more than|not more than|no longer than|not longer than'
  + '|not exceeding|no less than|not less than|no fewer than|not fewer than'
  + '|less than|fewer than|more than|within'
  + '|at most|at least|under|over|max(?:imum)?(?:\\s+of)?|min(?:imum)?(?:\\s+of)?|up to)\\s+)?';

// A number never starts right after "<digit>.", so a decimal ("1.5 minute")
// is read whole, or (for word counts) not at all, instead of from its tail.
// Short lengths are often spelled out ("a ten-word slogan", "two to three
// pages"). The word is kept as typed, like a digit.
const APB_NUMBER_WORD = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve'
  + '|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)';
const APB_WORD_RANGE = `${APB_NUMBER_WORD}(?:\\s*(?:-|\\u2013|to|and)\\s*${APB_NUMBER_WORD})?`;

// A word count may be written in thousands with a k ("1k", "2.5k"), kept as
// typed. Pages and minutes have no such form, so only counts take it.
const APB_COUNT_NUMBER = '(?:\\d{1,3}(?:\\.\\d{1,2})?k|\\d{1,3}(?:,\\d{3})+|\\d{1,5})';

const APB_COUNTED_RE = new RegExp(APB_LENGTH_QUALIFIER
  + `\\b(?<!\\d\\.)(${APB_COUNT_NUMBER}(?:\\s*(?:-|\\u2013|to|and)\\s*${APB_COUNT_NUMBER})?`
  + `|${APB_WORD_RANGE})`
  + '\\s*-?\\s*(words?|characters?|chars?)\\b', 'gi');

const APB_UNITISED_RE = new RegExp(APB_LENGTH_QUALIFIER
  + '\\b(?<!\\d\\.)(\\d{1,3}(?:\\.\\d+)?(?:\\s*(?:-|\\u2013|to|and)\\s*\\d{1,3}(?:\\.\\d+)?)?'
  + `|${APB_WORD_RANGE})`
  + '\\s*-?\\s*(pages?|paragraphs?|slides?|hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b', 'gi');

// "on one page of the site" or "two minutes of your time" is prose, not a
// length: a spelled-out count followed by "of the", "of your" and so on.
const APB_NUMBER_WORD_START_RE = new RegExp(`^${APB_NUMBER_WORD}\\b`, 'i');
const APB_OF_PROSE_RE = /^\s+of\s+(?:the|a|an|my|our|your|his|her|their|its|this|that|these|those)\b/i;

function apbFindLength(re, text) {
  re.lastIndex = 0;
  let match;
  while ((match = re.exec(text))) {
    const spelled = APB_NUMBER_WORD_START_RE.test(match[2]);
    if (!spelled || !APB_OF_PROSE_RE.test(text.slice(match.index + match[0].length))) return match;
  }
  return null;
}

function apbLengthQualifier(match) {
  return match[1] ? `${match[1].toLowerCase().replace(/\s+/g, ' ')} ` : '';
}

// A duration may go on with a smaller unit: "1 minute 30 second",
// "1 hour and 15 minutes". The second part is written like the first.
const APB_DURATION_RANK = [/^(?:hours?|hrs?)$/i, /^(?:minutes?|mins?)$/i, /^(?:seconds?|secs?)$/i];
const APB_DURATION_PART_RE = new RegExp('^\\s+(and\\s+)?(\\d{1,3}(?:\\.\\d+)?|' + APB_NUMBER_WORD + ')'
  + '\\s*-?\\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b', 'i');

function apbDurationRank(unit) {
  return APB_DURATION_RANK.findIndex((re) => re.test(unit));
}

function apbDurationRest(match, text) {
  const end = match.index + match[0].length;
  const none = { text: '', end };
  const rank = apbDurationRank(match[3]);
  if (rank < 0) return none;
  const part = APB_DURATION_PART_RE.exec(text.slice(end));
  if (!part || apbDurationRank(part[3]) <= rank) return none;
  return {
    text: ` ${part[1] ? 'and ' : ''}${part[2].toLowerCase()} ${part[3].toLowerCase()}`,
    end: end + part[0].length,
  };
}

// The same limit typed after the unit ("2 minutes max", "500 words or
// less") is kept too, as typed. Only whitespace may come between, so a
// comma ("300 words, at least one example") ends the length.
const APB_TRAILING_QUALIFIER_RE = /^\s+(max(?:imum)?|min(?:imum)?|at\s+most|at\s+least|tops|or\s+(?:less|fewer|under|more))\b/i;

function apbTrailingQualifier(match, text, from = match.index + match[0].length) {
  if (match[1]) return '';
  const after = APB_TRAILING_QUALIFIER_RE.exec(text.slice(from));
  return after ? ` ${after[1].toLowerCase().replace(/\s+/g, ' ')}` : '';
}

function apbLengthNumber(match) {
  return APB_NUMBER_WORD_START_RE.test(match[2]) ? match[2].toLowerCase() : match[2];
}

export function apbExtractLength(brief) {
  const text = String(brief == null ? '' : brief);
  // Each number may be a range as typed: "500-1000", "800 to 1,200", "500 and 800".
  const counted = apbFindLength(APB_COUNTED_RE, text);
  if (counted) return `${apbLengthQualifier(counted)}${apbLengthNumber(counted)} ${counted[3].toLowerCase()}${apbTrailingQualifier(counted, text)}`;
  const unitised = apbFindLength(APB_UNITISED_RE, text);
  if (unitised) {
    const rest = apbDurationRest(unitised, text);
    return `${apbLengthQualifier(unitised)}${apbLengthNumber(unitised)} ${unitised[3].toLowerCase()}`
      + `${rest.text}${apbTrailingQualifier(unitised, text, rest.end)}`;
  }
  const adjective = /\b(short|brief|long|in-depth|detailed)\b/i.exec(text);
  if (adjective) return adjective[1].toLowerCase();
  return '';
}

const APB_MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may'
  + '|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

// Full or short weekday names ("Friday", "Fri", "Thurs"); the short ones are
// word-bounded so "by Monica" or "by Sunset Boulevard" is not a deadline,
// and "before sun down" is not a Sunday.
const APB_WEEKDAY = '(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day'
  + '|(?:mon|tues?|wed|thu(?:rs?)?|fri|sat|sun(?!\\s+(?:up|down|sets?|rises?)\\b))\\b)';
// 12-hour times with am/pm, or 24-hour times such as "17:00".
const APB_CLOCK_TIME = '(?:(?:1[0-2]|0?[1-9])(?::\\d{2})?\\s?(?:am|pm)'
  + '|(?:[01]?\\d|2[0-3]):[0-5]\\d|noon|midnight)\\b';
const APB_DAY_PART = '(?:morning|afternoon|evening)\\b';

const APB_DEADLINE_RE = new RegExp(
  '\\b(?:by|before|due(?:\\s+on)?)\\s+('
  + `(?:${APB_CLOCK_TIME}`
  + `(?:\\s+(?:today|tomorrow|tonight|(?:on\\s+)?(?:(?:next|this|coming)\\s+)?${APB_WEEKDAY}))?`
  + `|(?:this\\s+)?${APB_DAY_PART}`
  + `|(?:(?:next|this|coming)\\s+)?${APB_WEEKDAY}`
  + '|tomorrow|today|next week|this week'
  + `|\\d{1,2}(?:st|nd|rd|th)?(?:\\s+of)?\\s+${APB_MONTH}\\b`
  + `|${APB_MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`
  + '|\\d{4}-\\d{2}-\\d{2}'
  + '|\\d{1,2}/\\d{1,2}(?:/\\d{2}(?:\\d{2})?)?\\b'
  + '|tonight|next month|this month'
  + '|(?:the\\s+)?end of (?:the\\s+)?(?:day|week|month|year)\\b'
  + '|(?:eod|eow|cob)\\b'
  + `|the\\s+\\d{1,2}(?:st|nd|rd|th)(?:\\s+of\\s+${APB_MONTH})?\\b`
  + `)(?:,?\\s+(?:at\\s+)?${APB_CLOCK_TIME}|\\s+${APB_DAY_PART})?`
  + ')',
  'i',
);

export function apbExtractDeadline(brief) {
  const match = APB_DEADLINE_RE.exec(String(brief == null ? '' : brief));
  return match ? match[1] : '';
}

export function apbExtractSignals(brief) {
  return {
    audience: apbExtractAudience(brief),
    tone: apbExtractTone(brief),
    length: apbExtractLength(brief),
    deadline: apbExtractDeadline(brief),
  };
}
