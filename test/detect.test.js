import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  APB_KINDS, APB_KIND_LABELS, APB_KIND_TIEBREAK,
  apbScoreKinds, apbDetectKind, apbBriefHead,
  apbExtractAudience, apbExtractTone, apbExtractLength,
  apbExtractDeadline, apbExtractSignals,
} from '../src/detect.js';

test('exposes seven kinds, each with a label', () => {
  assert.deepEqual(APB_KINDS, ['writing', 'code', 'plan', 'analysis', 'research', 'design', 'general']);
  for (const kind of APB_KINDS) {
    assert.equal(typeof APB_KIND_LABELS[kind], 'string');
    assert.ok(APB_KIND_LABELS[kind].length > 0);
  }
});

test('tie-break order lists every kind exactly once', () => {
  assert.deepEqual([...APB_KIND_TIEBREAK].sort(), [...APB_KINDS].sort());
  assert.deepEqual(APB_KIND_TIEBREAK, ['research', 'code', 'design', 'analysis', 'plan', 'writing', 'general']);
});

test('picks each kind from a representative brief', () => {
  assert.equal(apbDetectKind('Write a blog post about our new newsletter'), 'writing');
  assert.equal(apbDetectKind('Fix the bug in the login api endpoint'), 'code');
  assert.equal(apbDetectKind('I need a roadmap and timeline for the launch'), 'plan');
  assert.equal(apbDetectKind('Compare these two spreadsheets and give me the trends'), 'analysis');
  assert.equal(apbDetectKind('A logo and colour palette for my brand'), 'design');
  assert.equal(apbDetectKind('Research the benefits and drawbacks of a four-day week'), 'research');
});

test('a research brief about code is research, not code', () => {
  // Issue #41: a research-and-report brief that names WordPress used to get
  // the Code role line and "Give me the working code".
  const brief = 'I am looking into do some research into buildertrend.com, updating the current '
    + 'wordpress - wp-rig, to a custom theme and headless wordpress. I would like to know '
    + 'everything that would be involved, what would the benifis be, what would be the drawbacks. '
    + 'Use my branded buildertrend guide, to produce a PDF with everything.';
  assert.equal(apbDetectKind(brief), 'research');
  // One research word against one code word: research wins the tie.
  assert.equal(apbDetectKind('research wordpress'), 'research');
  // A real code job still reads as code.
  assert.equal(apbDetectKind('Fix the bug in the login api endpoint'), 'code');
});

test('scores distinct keywords, not repeats', () => {
  // "blog" ten times is one distinct keyword; the code brief matches three.
  const repeated = apbScoreKinds('blog blog blog blog blog blog blog blog blog blog');
  assert.equal(repeated.writing, 1);
  const varied = apbScoreKinds('the api endpoint has a bug');
  assert.equal(varied.code, 3);
  assert.equal(apbDetectKind('blog blog blog blog. the api endpoint has a bug'), 'code');
});

test('falls back to general for empty and keyword-free briefs', () => {
  assert.equal(apbDetectKind(''), 'general');
  assert.equal(apbDetectKind('   '), 'general');
  assert.equal(apbDetectKind(null), 'general');
  assert.equal(apbDetectKind('help me decide what to have for dinner tonight'), 'general');
});

test('applies the tie-break when two kinds score equally', () => {
  // "logo" scores design 1; "bug" scores code 1; code precedes design.
  const scores = apbScoreKinds('the logo has a bug');
  assert.equal(scores.design, 1);
  assert.equal(scores.code, 1);
  assert.equal(apbDetectKind('the logo has a bug'), 'code');
});

test('a tie goes to writing when the head names a piece of writing', () => {
  // Issue #49: the topic used to beat the deliverable on a 1-1 tie.
  assert.equal(apbDetectKind('a short bio for my website'), 'writing');
  assert.equal(apbDetectKind('a tweet about our product launch'), 'writing');
  assert.equal(apbDetectKind('an email to customers about a bug we fixed'), 'writing');
  // The head names the code job, so the tie-break still applies.
  assert.equal(apbDetectKind('fix the bug in my email signup form'), 'code');
  // The head holds a word from the rival kind too: no override.
  assert.equal(apbDetectKind('write a function to parse dates'), 'code');
  assert.equal(apbDetectKind('draft a schedule for next week'), 'plan');
  // Not a tie with writing: research still wins.
  assert.equal(apbDetectKind('research moving our WordPress site to headless'), 'research');
});

test('brief head stops at the first preposition', () => {
  assert.equal(apbBriefHead('a short bio for my website'), 'a short bio ');
  assert.equal(apbBriefHead('a tagline'), 'a tagline');
  assert.equal(apbBriefHead(null), '');
});

test('general never scores above zero', () => {
  assert.equal(apbScoreKinds('write code and plan a design analysis').general, 0);
});

test('matches on word boundaries, not substrings', () => {
  // "barcodes" contains "code"; "brandish" contains "brand". Neither
  // may score, or every brief mentioning a barcode becomes a code job.
  assert.equal(apbScoreKinds('barcodes brandish').code, 0);
  assert.equal(apbScoreKinds('barcodes brandish').design, 0);
});

test('extracts an audience from each cue phrase', () => {
  assert.equal(apbExtractAudience('a blog post for homeowners'), 'homeowners');
  assert.equal(apbExtractAudience('aimed at small business owners'), 'small business owners');
  assert.equal(apbExtractAudience('targeted at new parents'), 'new parents');
  assert.equal(apbExtractAudience('targeting first time buyers'), 'first time buyers');
  assert.equal(apbExtractAudience('the audience is retired teachers'), 'retired teachers');
  assert.equal(apbExtractAudience('Audience: busy parents'), 'busy parents');
});

test('audience capture stops at punctuation and caps at five words', () => {
  assert.equal(apbExtractAudience('friendly tone, for homeowners, about 800 words'), 'homeowners');
  assert.equal(
    apbExtractAudience('for one two three four five six seven'),
    'one two three four five',
  );
});

test('audience rejects filler captures and very short ones', () => {
  assert.equal(apbExtractAudience('do this for me'), '');
  assert.equal(apbExtractAudience('for free'), '');
  assert.equal(apbExtractAudience('for us'), '');
  assert.equal(apbExtractAudience('write something'), '');
});

test('audience cue must be a whole word', () => {
  // "before" contains "for" but must not trigger the cue.
  assert.equal(apbExtractAudience('finish it before Christmas dinner'), '');
});

test('collects every tone word in brief order', () => {
  assert.equal(apbExtractTone('keep it casual and warm'), 'casual, warm');
  assert.equal(apbExtractTone('a warm but casual piece'), 'warm, casual');
  assert.equal(apbExtractTone('friendly tone please'), 'friendly');
  assert.equal(apbExtractTone('no tone words here'), '');
});

test('skips tone words the brief asks to avoid', () => {
  assert.equal(apbExtractTone('Write a newsletter for our customers, not too formal'), '');
  assert.equal(apbExtractTone('Write a non-technical explanation of APIs for managers'), '');
  assert.equal(apbExtractTone('Draft a formal complaint letter, avoid sounding casual'), 'formal');
  assert.equal(apbExtractTone('warm, but don\u2019t be blunt'), 'warm');
  assert.equal(apbExtractTone('nothing academic, keep it plain'), 'plain');
  assert.equal(apbExtractTone('without being overly technical'), '');
  assert.equal(apbExtractTone('Make this email sound less formal'), '');
  assert.equal(apbExtractTone('make it more casual and less technical'), 'casual');
  assert.equal(apbExtractTone('formal, less playful'), 'formal');
  assert.equal(apbExtractTone('a little less blunt, still friendly'), 'friendly');
});

test('a negation in another clause does not hide a tone word', () => {
  assert.equal(apbExtractTone('friendly and formal'), 'friendly, formal');
  assert.equal(apbExtractTone('not long. Keep it formal'), 'formal');
  assert.equal(apbExtractTone('not formal but friendly'), 'friendly');
  assert.equal(apbExtractTone('not too formal, but formal enough for a bank'), 'formal');
});

test('length matches the three patterns in priority order', () => {
  assert.equal(apbExtractLength('about 800 words, 3 pages, keep it short'), '800 words');
  assert.equal(apbExtractLength('3 paragraphs, keep it short'), '3 paragraphs');
  assert.equal(apbExtractLength('keep it in-depth'), 'in-depth');
  assert.equal(apbExtractLength('no length here'), '');
});

test('length keeps thousands separators and accepts a hyphen before the unit', () => {
  assert.equal(apbExtractLength('Write a 1,500 word article for nurses'), '1,500 word');
  assert.equal(apbExtractLength('a 1,200 character bio'), '1,200 character');
  assert.equal(apbExtractLength('a 1500-word post'), '1500 word');
  assert.equal(apbExtractLength('a 2,000-word essay'), '2,000 word');
  assert.equal(apbExtractLength('a 5-page report'), '5 page');
  assert.equal(apbExtractLength('a 10-minute talk'), '10 minute');
  assert.equal(apbExtractLength('Write a 30-second ad script for parents'), '30 second');
  assert.equal(apbExtractLength('Write a 60 second elevator pitch'), '60 second');
  assert.equal(apbExtractLength('Write a 90-second video script'), '90 second');
  assert.equal(apbExtractLength('a 15 sec promo'), '15 sec');
  assert.equal(apbExtractLength('somewhere between 500-800 words'), '500-800 words');
});

test('length reads word and character counts written with a k, kept as typed', () => {
  assert.equal(apbExtractLength('a 1k word blog post'), '1k word');
  assert.equal(apbExtractLength('a 2.5k-word guide'), '2.5k word');
  assert.equal(apbExtractLength('write 1.5k words on remote work'), '1.5k words');
  assert.equal(apbExtractLength('a 1K word post'), '1K word');
  assert.equal(apbExtractLength('a 12k character limit'), '12k character');
  assert.equal(apbExtractLength('under 1k words'), 'under 1k words');
  assert.equal(apbExtractLength('1k-2k words'), '1k-2k words');
  assert.equal(apbExtractLength('somewhere around 1-2k words'), '1-2k words');
  assert.equal(apbExtractLength('a 1kg bag of coffee, 300 words'), '300 words');
  assert.equal(apbExtractLength('a 2k page manual'), '');
});

test('length keeps both ends of a range', () => {
  assert.equal(apbExtractLength('Write a 500-1000 word blog post'), '500-1000 word');
  assert.equal(apbExtractLength('Write an 800 to 1,200 word article'), '800 to 1,200 word');
  assert.equal(apbExtractLength('Write between 500 and 800 words on composting'), '500 and 800 words');
  assert.equal(apbExtractLength('A 1,500-2,000 word guide'), '1,500-2,000 word');
  assert.equal(apbExtractLength('a 500 - 800 word intro'), '500 - 800 word');
  assert.equal(apbExtractLength('a 2-3 page summary'), '2-3 page');
  assert.equal(apbExtractLength('5 to 10 slides for the board'), '5 to 10 slides');
  assert.equal(apbExtractLength('a 1,500 word article'), '1,500 word');
  assert.equal(apbExtractLength('a 1500-word post'), '1500 word');
});

test('length accepts single-digit word counts', () => {
  assert.equal(apbExtractLength('Write a 5-word tagline for my bakery'), '5 word');
  assert.equal(apbExtractLength('Give me a 7 word headline'), '7 word');
  assert.equal(apbExtractLength('A 6-word story'), '6 word');
});

test('length accepts spelled-out counts, kept as typed', () => {
  assert.equal(apbExtractLength('write a ten-word slogan'), 'ten word');
  assert.equal(apbExtractLength('write a two-page letter'), 'two page');
  assert.equal(apbExtractLength('a three paragraph cover letter'), 'three paragraph');
  assert.equal(apbExtractLength('a five minute talk'), 'five minute');
  assert.equal(apbExtractLength('a Twelve-Slide deck'), 'twelve slide');
  assert.equal(apbExtractLength('twenty characters for the label'), 'twenty characters');
  assert.equal(apbExtractLength('two to three pages on composting'), 'two to three pages');
  assert.equal(apbExtractLength('no more than ten words'), 'no more than ten words');
  assert.equal(apbExtractLength('a one-page summary of the project'), 'one page');
  assert.equal(apbExtractLength('three paragraphs of text'), 'three paragraphs');
});

test('a spelled-out count followed by "of the" is prose, not a length', () => {
  assert.equal(apbExtractLength('put the offer on one page of the site'), '');
  assert.equal(apbExtractLength('a promo that takes two minutes of your time'), '');
  assert.equal(apbExtractLength('on one page of the site, under 300 words'), 'under 300 words');
  assert.equal(apbExtractLength('one page of the site, then a five minute video'), 'five minute');
  assert.equal(apbExtractLength('someone pages me often'), '');
});

test('length keeps a decimal whole instead of reading the digits after the point', () => {
  assert.equal(apbExtractLength('a 1.5 minute video script'), '1.5 minute');
  assert.equal(apbExtractLength('a speech of 3.5 minutes'), '3.5 minutes');
  assert.equal(apbExtractLength('a 0.5 page summary'), '0.5 page');
  assert.equal(apbExtractLength('a 1.5-2 minute explainer'), '1.5-2 minute');
  assert.equal(apbExtractLength('a 2 to 2.5 minute pitch'), '2 to 2.5 minute');
  assert.equal(apbExtractLength('under 1.5 pages'), 'under 1.5 pages');
  assert.equal(apbExtractLength('a 10-minute talk'), '10 minute');
});

test('length does not read a word count from after a decimal point', () => {
  assert.equal(apbExtractLength('about 2.500 words'), '');
  assert.equal(apbExtractLength('about 2.500 words, 3 pages'), '3 pages');
  assert.equal(apbExtractLength('a 1,500 word article'), '1,500 word');
});

test('keeps a limit typed before the length', () => {
  assert.equal(apbExtractLength('Write a LinkedIn post for recruiters, no more than 200 words'), 'no more than 200 words');
  assert.equal(apbExtractLength('Write a short bio for my website, under 100 words'), 'under 100 words');
  assert.equal(apbExtractLength('Write an article for beginners. Keep it under 1000 words.'), 'under 1000 words');
  assert.equal(apbExtractLength('Under 1,500 words please'), 'under 1,500 words');
  assert.equal(apbExtractLength('less than 280 characters'), 'less than 280 characters');
  assert.equal(apbExtractLength('fewer than 50 words'), 'fewer than 50 words');
  assert.equal(apbExtractLength('not more than 300 words'), 'not more than 300 words');
  assert.equal(apbExtractLength('at most 2 pages'), 'at most 2 pages');
  assert.equal(apbExtractLength('at least 3 pages'), 'at least 3 pages');
  assert.equal(apbExtractLength('more than 500 words'), 'more than 500 words');
  assert.equal(apbExtractLength('over 10 slides'), 'over 10 slides');
  assert.equal(apbExtractLength('max 150 words'), 'max 150 words');
  assert.equal(apbExtractLength('a maximum of 5 minutes'), 'maximum of 5 minutes');
  assert.equal(apbExtractLength('up to 500-800 words'), 'up to 500-800 words');
  assert.equal(apbExtractLength('under 30 seconds'), 'under 30 seconds');
});

test('length reads hours as a duration', () => {
  assert.equal(apbExtractLength('Write a 2 hour workshop plan'), '2 hour');
  assert.equal(apbExtractLength('Write an agenda for a 3-hour meeting'), '3 hour');
  assert.equal(apbExtractLength('a 2 hrs session'), '2 hrs');
  assert.equal(apbExtractLength('a 1.5 hr seminar'), '1.5 hr');
  assert.equal(apbExtractLength('a two-hour class'), 'two hour');
  assert.equal(apbExtractLength('a talk of no more than 2 hours'), 'no more than 2 hours');
});

test('length keeps both parts of a two-part duration', () => {
  assert.equal(apbExtractLength('Write a 1 minute 30 second ad'), '1 minute 30 second');
  assert.equal(apbExtractLength('a 1 hour 15 minute workshop'), '1 hour 15 minute');
  assert.equal(apbExtractLength('a talk of 1 hour and 15 minutes'), '1 hour and 15 minutes');
  assert.equal(apbExtractLength('a 2 min 30 sec video'), '2 min 30 sec');
  assert.equal(apbExtractLength('a 1 hour 2.5 minute slot'), '1 hour 2.5 minute');
  assert.equal(apbExtractLength('a 1 minute 30-second spot'), '1 minute 30 second');
});

test('a second duration part needs a smaller unit', () => {
  assert.equal(apbExtractLength('5 minutes 10 slides'), '5 minutes');
  assert.equal(apbExtractLength('30 seconds 2 minutes'), '30 seconds');
  assert.equal(apbExtractLength('a 1 minute 1 minute loop'), '1 minute');
  assert.equal(apbExtractLength('2 minutes, 30 seconds for questions'), '2 minutes');
});

test('a limit typed after a two-part duration is kept', () => {
  assert.equal(apbExtractLength('a 1 minute 30 second ad, tops'), '1 minute 30 second');
  assert.equal(apbExtractLength('a speech of 1 minute 30 seconds max'), '1 minute 30 seconds max');
  assert.equal(apbExtractLength('2 hours or less'), '2 hours or less');
});

test('keeps a limit typed after the length', () => {
  assert.equal(apbExtractLength('Write a speech for my team, 2 minutes max'), '2 minutes max');
  assert.equal(apbExtractLength('Write a post, 500 words or less'), '500 words or less');
  assert.equal(apbExtractLength('Write a post, 500 words at most'), '500 words at most');
  assert.equal(apbExtractLength('Write a post, 500 words maximum'), '500 words maximum');
  assert.equal(apbExtractLength('Write a post, 500 words or fewer'), '500 words or fewer');
  assert.equal(apbExtractLength('a pitch, 90 seconds tops'), '90 seconds tops');
  assert.equal(apbExtractLength('3 pages or under'), '3 pages or under');
  assert.equal(apbExtractLength('an essay of 1,000 words minimum'), '1,000 words minimum');
  assert.equal(apbExtractLength('an essay of 1,000 words at least'), '1,000 words at least');
  assert.equal(apbExtractLength('an essay of 1,000 words or more'), '1,000 words or more');
  assert.equal(apbExtractLength('a talk, 10 Minutes  Max'), '10 minutes max');
});

test('a trailing limit is not read past a comma or after a leading one', () => {
  assert.equal(apbExtractLength('300 words, at least one example'), '300 words');
  assert.equal(apbExtractLength('Write a speech for my team, max 2 minutes'), 'max 2 minutes');
  assert.equal(apbExtractLength('under 500 words max'), 'under 500 words');
});

test('keeps "within", "no longer than" and "not exceeding" limits', () => {
  assert.equal(apbExtractLength('write a bio, keep it within 150 words'), 'within 150 words');
  assert.equal(apbExtractLength('write a post no longer than 300 words'), 'no longer than 300 words');
  assert.equal(apbExtractLength('write a post not longer than 300 words'), 'not longer than 300 words');
  assert.equal(apbExtractLength('write a post not exceeding 500 words'), 'not exceeding 500 words');
  assert.equal(apbExtractLength('a report within 2 pages'), 'within 2 pages');
  assert.equal(apbExtractLength('a talk no longer than 10 minutes'), 'no longer than 10 minutes');
});

test('keeps "no less than" and "no fewer than" minimums', () => {
  assert.equal(apbExtractLength('Write a blog post of no less than 300 words'), 'no less than 300 words');
  assert.equal(apbExtractLength('not less than 300 words'), 'not less than 300 words');
  assert.equal(apbExtractLength('a deck of no fewer than 5 slides'), 'no fewer than 5 slides');
  assert.equal(apbExtractLength('not fewer than 2 pages'), 'not fewer than 2 pages');
  assert.equal(apbExtractLength('less than 280 characters'), 'less than 280 characters');
});

test('deadline matches the accepted date shapes', () => {
  assert.equal(apbExtractDeadline('needed by Friday'), 'Friday');
  assert.equal(apbExtractDeadline('due tomorrow'), 'tomorrow');
  assert.equal(apbExtractDeadline('before next week'), 'next week');
  assert.equal(apbExtractDeadline('by 12th of March'), '12th of March');
  assert.equal(apbExtractDeadline('by 2026-09-06'), '2026-09-06');
  assert.equal(apbExtractDeadline('sometime soonish'), '');
});

test('deadline keeps next, this or coming before a weekday', () => {
  assert.equal(apbExtractDeadline('Send the email to my team by next Friday'), 'next Friday');
  assert.equal(apbExtractDeadline('Finish the deck by this Thursday'), 'this Thursday');
  assert.equal(apbExtractDeadline('Draft the post before next Monday'), 'next Monday');
  assert.equal(apbExtractDeadline('Due next Tuesday: a launch checklist'), 'next Tuesday');
  assert.equal(apbExtractDeadline('by coming Wednesday'), 'coming Wednesday');
  assert.equal(apbExtractDeadline('needed by Friday'), 'Friday');
  assert.equal(apbExtractDeadline('before next week'), 'next week');
});

test('deadline matches month-first, abbreviated and numeric dates', () => {
  assert.equal(apbExtractDeadline('Write a blog post by March 3rd for homeowners'), 'March 3rd');
  assert.equal(apbExtractDeadline('a speech by December 12'), 'December 12');
  assert.equal(apbExtractDeadline('by Dec 12'), 'Dec 12');
  assert.equal(apbExtractDeadline('due Sept. 3, 2027 at noon'), 'Sept. 3, 2027 at noon');
  assert.equal(apbExtractDeadline('by 3 Dec'), '3 Dec');
  assert.equal(apbExtractDeadline('by 12/15'), '12/15');
  assert.equal(apbExtractDeadline('by 12/15/2026'), '12/15/2026');
});

test('deadline accepts relative phrases like "end of day" and "the 15th"', () => {
  assert.equal(apbExtractDeadline('Write the report by end of day'), 'end of day');
  assert.equal(apbExtractDeadline('Draft the email by EOD'), 'EOD');
  assert.equal(apbExtractDeadline('Finish the deck by the end of the week'), 'the end of the week');
  assert.equal(apbExtractDeadline('Send the proposal by tonight'), 'tonight');
  assert.equal(apbExtractDeadline('Write a post by the 15th'), 'the 15th');
  assert.equal(apbExtractDeadline('due the 3rd of May'), 'the 3rd of May');
  assert.equal(apbExtractDeadline('Write a recap by the end of the month'), 'the end of the month');
  assert.equal(apbExtractDeadline('Plan the launch by next month'), 'next month');
});

test('deadline keeps a time of day, alone or after a day or date', () => {
  assert.equal(apbExtractDeadline('an email to my team by 5pm'), '5pm');
  assert.equal(apbExtractDeadline('a summary by noon tomorrow'), 'noon tomorrow');
  assert.equal(apbExtractDeadline('a speech by 9:30am'), '9:30am');
  assert.equal(apbExtractDeadline('notes by Friday at 3pm'), 'Friday at 3pm');
  assert.equal(apbExtractDeadline('a speech by Friday morning'), 'Friday morning');
  assert.equal(apbExtractDeadline('the recap by 10 AM today'), '10 AM today');
  assert.equal(apbExtractDeadline('a reply before 5pm on Friday'), '5pm on Friday');
  assert.equal(apbExtractDeadline('the deck by tomorrow afternoon'), 'tomorrow afternoon');
  assert.equal(apbExtractDeadline('a status update by this evening'), 'this evening');
  assert.equal(apbExtractDeadline('the invoice by 12/15 at midnight'), '12/15 at midnight');
  assert.equal(apbExtractDeadline('needed by Friday at the latest'), 'Friday');
});

test('deadline accepts "due on", short weekday names and 24-hour times', () => {
  assert.equal(apbExtractDeadline('plan our office move, due on Friday'), 'Friday');
  assert.equal(apbExtractDeadline('plan the product launch, due on March 3rd'), 'March 3rd');
  assert.equal(apbExtractDeadline('plan a team offsite by Fri'), 'Fri');
  assert.equal(apbExtractDeadline('a launch plan by Mon 9am'), 'Mon 9am');
  assert.equal(apbExtractDeadline('the notes by next Wed.'), 'next Wed');
  assert.equal(apbExtractDeadline('a checklist for the server migration by 17:00'), '17:00');
  assert.equal(apbExtractDeadline('the summary due Thurs at 17:30'), 'Thurs at 17:30');
  assert.equal(apbExtractDeadline('a reply by 10:30 tomorrow'), '10:30 tomorrow');
});

test('deadline does not read names, sunsets or "on time" as dates', () => {
  assert.equal(apbExtractDeadline('a thank-you note written by Monica'), '');
  assert.equal(apbExtractDeadline('a walking tour by Sunset Boulevard'), '');
  assert.equal(apbExtractDeadline('finish the hike before sun down'), '');
  assert.equal(apbExtractDeadline('a reminder that rent is due on time'), '');
  assert.equal(apbExtractDeadline('a widescreen deck in 16:9'), '');
});

test('deadline ignores numbers that are not a time of day', () => {
  assert.equal(apbExtractDeadline('a thank-you note signed by 5 people'), '');
  assert.equal(apbExtractDeadline('by 25pm'), '');
  assert.equal(apbExtractDeadline('by 3pmx'), '');
});

test('deadline ignores "by" phrases that are not dates', () => {
  assert.equal(apbExtractDeadline('by the way, keep it short'), '');
  assert.equal(apbExtractDeadline('send it by email'), '');
  assert.equal(apbExtractDeadline('done by March'), '');
  assert.equal(apbExtractDeadline('by mayday 3'), '');
  assert.equal(apbExtractDeadline('by 3 mayday'), '');
  assert.equal(apbExtractDeadline('by March 300'), '');
  assert.equal(apbExtractDeadline('by the end, keep it short'), '');
  assert.equal(apbExtractDeadline('by the 15 people on the team'), '');
  assert.equal(apbExtractDeadline('by eodx'), '');
});

test('extractSignals returns all four keys, empty when absent', () => {
  assert.deepEqual(apbExtractSignals(''), {
    audience: '', tone: '', length: '', deadline: '',
  });
  assert.deepEqual(
    apbExtractSignals('A friendly blog post of 800 words for homeowners, due Friday'),
    { audience: 'homeowners', tone: 'friendly', length: '800 words', deadline: 'Friday' },
  );
});

test('every extracted value is copied verbatim from the brief', () => {
  // Extraction must invent nothing: every value returned has to be findable
  // in the brief, case-insensitively — the extractors deliberately lowercase
  // some of their output, so an exact-case comparison would be wrong here.
  // The deepEqual below pins the exact expected values for this brief; the
  // loop generalises the weaker "nothing was invented" guarantee. The other
  // half — that the brief still appears whole in the finished prompt — is
  // asserted in test/assembler.test.js, the only place an assembled output
  // exists to assert against.
  const brief = 'A friendly blog post of 800 words for homeowners, due Friday';
  const signals = apbExtractSignals(brief);
  assert.deepEqual(signals, {
    audience: 'homeowners', tone: 'friendly', length: '800 words', deadline: 'Friday',
  });
  for (const [key, value] of Object.entries(signals)) {
    assert.ok(value, `${key} should have fired for this brief`);
    // Tone joins multiple matches with ", "; check each part on its own
    // rather than the joined string, which is not a substring of the brief.
    for (const part of value.split(', ')) {
      assert.ok(
        brief.toLowerCase().includes(part.toLowerCase()),
        `${key} returned ${JSON.stringify(part)}, which is not present in the brief`,
      );
    }
  }
});

test('a rejected audience capture falls through to the next occurrence', () => {
  assert.equal(
    apbExtractAudience('Write this for me. It should be about plumbers for homeowners.'),
    'homeowners',
  );
  // Still returns nothing when every occurrence is rejected.
  assert.equal(apbExtractAudience('do this for me and for us'), '');
});

test('a rejected capture with no punctuation still lets the next cue through', () => {
  assert.equal(apbExtractAudience('Plan a trip for 2 weeks for my family'), 'my family');
  assert.equal(apbExtractAudience('Write onboarding docs for a week for new hires'), 'new hires');
  assert.equal(apbExtractAudience('Plan a workshop for two hours for my team'), 'my team');
  assert.equal(apbExtractAudience('Plan a class for 30 minutes for beginners'), 'beginners');
  assert.equal(apbExtractAudience('Write a 30-second ad for 30 seconds for parents'), 'parents');
  assert.equal(apbExtractAudience('Write a post for me about pipes for homeowners'), 'homeowners');
  assert.equal(apbExtractAudience('plan meals for next week for the kids'), 'the kids');
});

test('audience ignores durations, dates and times after "for"', () => {
  assert.equal(apbExtractAudience('a talk for 5 minutes'), '');
  assert.equal(apbExtractAudience('I need it for Friday'), '');
  assert.equal(apbExtractAudience('plan meals for next week'), '');
  assert.equal(apbExtractAudience('book a table for tonight'), '');
  assert.equal(apbExtractAudience('a schedule for March'), '');
  assert.equal(apbExtractAudience('for two hours, for busy parents'), 'busy parents');
});

test('audience capture stops before the topic starts', () => {
  assert.equal(apbExtractAudience('a blog post for homeowners about choosing a plumber'), 'homeowners');
  assert.equal(apbExtractAudience('an email for new customers explaining our returns policy'), 'new customers');
  assert.equal(apbExtractAudience('a guide for small business owners on VAT'), 'small business owners');
  assert.equal(apbExtractAudience('for teachers who hate marking'), 'teachers who hate marking');
});

test('audience ends at "in" before a count, a format or a language', () => {
  assert.equal(apbExtractAudience('Summarize this for my boss in 3 bullet points'), 'my boss');
  assert.equal(apbExtractAudience('Write an email for my team in plain English'), 'my team');
  assert.equal(apbExtractAudience('explain it for my parents in simple words'), 'my parents');
  assert.equal(apbExtractAudience('a recap for the board in two paragraphs'), 'the board');
  assert.equal(apbExtractAudience('a welcome note for new hires in Spanish'), 'new hires');
  // Any other "in" still describes the people.
  assert.equal(apbExtractAudience('Write a talk for teens in high school'), 'teens in high school');
  assert.equal(apbExtractAudience('a guide for nurses in rural clinics'), 'nurses in rural clinics');
});

test('audience keeps a "to" inside an age range or a "who" clause', () => {
  assert.equal(apbExtractAudience('Write a story for kids aged 6 to 8'), 'kids aged 6 to 8');
  assert.equal(apbExtractAudience('a quiz for children aged six to eight'), 'children aged six to eight');
  assert.equal(
    apbExtractAudience('Write an article for people who are new to investing'),
    'people who are new to investing',
  );
  assert.equal(
    apbExtractAudience('a guide for kids aged 6 to 8 about dinosaurs'),
    'kids aged 6 to 8',
  );
  // Outside those, "to" still starts the purpose.
  assert.equal(apbExtractAudience('a leaflet for homeowners to read'), 'homeowners');
  assert.equal(apbExtractAudience('a talk for 20 people to inspire them'), '20 people');
});

test('audience skips purposes that open on "a" or "an"', () => {
  assert.equal(apbExtractAudience('a cover letter for a marketing job'), '');
  assert.equal(apbExtractAudience('a toast for a wedding, for the groom\'s family'), "the groom's family");
});

test('ambiguous words no longer drag a brief to the wrong kind', () => {
  assert.equal(apbDetectKind('Write a 5 minute video script for my channel'), 'writing');
  assert.equal(apbDetectKind('Fix my CV so it reads better'), 'writing');
  assert.equal(apbDetectKind('Write a cover letter for a marketing job'), 'writing');
  assert.equal(apbDetectKind('Build me a weekly meal plan'), 'plan');
  assert.equal(apbDetectKind('A python script that renames my photos'), 'code');
  assert.equal(apbDetectKind('Write a product description for my candles'), 'writing');
});

test('audience rejects the thing being made and reaches a later "for"', () => {
  assert.equal(apbExtractAudience('I need a logo for my bakery'), '');
  assert.equal(apbExtractAudience('Write a short bio for my website'), '');
  assert.equal(
    apbExtractAudience('Write copy for the homepage of my plumbing business for homeowners in Leeds'),
    'homeowners in Leeds',
  );
  assert.equal(apbExtractAudience('Create a meal plan for the week for 4 people'), '4 people');
  // A later "for" ends the capture instead of being swallowed into it.
  assert.equal(apbExtractAudience('Write copy for my clients for the holidays'), 'my clients');
  // People stay accepted, even when a thing word sits in front of them.
  assert.equal(apbExtractAudience('Write emails for our customers'), 'our customers');
  assert.equal(apbExtractAudience('a post for small business owners'), 'small business owners');
  assert.equal(apbExtractAudience('Plan a trip for 2 weeks for my family'), 'my family');
});

test('audience rejects a software, course or post being made, and reaches the people after it', () => {
  assert.equal(apbExtractAudience('a description for my WordPress plugin'), '');
  assert.equal(apbExtractAudience("a caption for my app's launch post"), '');
  assert.equal(apbExtractAudience('a blurb for my online course'), '');
  assert.equal(apbExtractAudience('a script for my YouTube channel'), '');
  assert.equal(apbExtractAudience('docs for our plugins'), '');
  assert.equal(
    apbExtractAudience('a description for my plugin for small business owners'),
    'small business owners',
  );
  // The head noun is the last word, so these still name people.
  assert.equal(apbExtractAudience('a flyer for theme park visitors'), 'theme park visitors');
  assert.equal(apbExtractAudience('a newsletter for book lovers'), 'book lovers');
  assert.equal(apbExtractAudience('a guide for course creators'), 'course creators');
});

test('audience rejects the platform a piece is posted on', () => {
  assert.equal(apbExtractAudience('Write a short bio for LinkedIn'), '');
  assert.equal(apbExtractAudience('a caption for Instagram'), '');
  assert.equal(apbExtractAudience('a thread for Twitter'), '');
  assert.equal(apbExtractAudience('a video script for TikTok'), '');
  assert.equal(apbExtractAudience('a post for LinkedIn for recruiters'), 'recruiters');
  // The head noun decides: these are people who use the platform.
  assert.equal(apbExtractAudience('a guide for YouTube creators'), 'YouTube creators');
  assert.equal(apbExtractAudience('tips for Instagram influencers'), 'Instagram influencers');
});

test('audience skips purposes that open on an -ing word', () => {
  assert.equal(apbExtractAudience('build an app for tracking expenses'), '');
  assert.equal(apbExtractAudience('write a guide for getting started with budgeting'), '');
  assert.equal(apbExtractAudience('a checklist for moving house'), '');
  assert.equal(apbExtractAudience('write code for parsing CSV in Python'), '');
  assert.equal(apbExtractAudience('a guide for getting started, for teenagers'), 'teenagers');
  assert.equal(apbExtractAudience('an app for tracking expenses for students'), 'students');
});

test('audience keeps -ing words that describe people', () => {
  assert.equal(apbExtractAudience('a meal plan for working parents'), 'working parents');
  assert.equal(apbExtractAudience('a guide for aspiring writers'), 'aspiring writers');
  assert.equal(apbExtractAudience('an email for existing customers'), 'existing customers');
});
