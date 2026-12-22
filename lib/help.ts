// The "How is this worked out?" text for every dashboard section, shown behind the ⓘ buttons.
// Edit the wording here. If a calculation changes, change its text too.
//
// Keep to ordinary characters, without stars or arrows.
import {
  BEST_LIMIT, COMMENTS_LIMIT, COMPARE_MIN, ATTENTION_LIMIT, LOW_SAMPLE, MIN_FOR_AVERAGE, MIN_RATINGS_TO_RANK,
} from '@/lib/areaStats'
import { DRIVER_MIN_AREA, DRIVER_MIN_PAIRS, MIN_LINK } from '@/lib/drivers'
import { MAX_AREAS } from '@/lib/palette'
import { THEME_SHOW } from '@/lib/themes'

export type HelpEntry = {
  title: string
  shows: string
  from: string
  how: string
  careful: string
  // What the "Right now" line describes. Sections with their own rules have none.
  scope?: 'none'
}

const FILTERED = 'Feedback that matches the branch, outlet, group and dates chosen at the top.'

export const HELP = {
  cards: {
    title: 'Headline numbers',
    shows: 'The five numbers for the chosen period, and how each has moved.',
    from: FILTERED,
    how:
      'Total Feedback counts responses.\nOverall Avg averages each response across Food, Service and General Ambiance, then averages those.\n' +
      'NPS is the percentage of promoters (9-10) minus the percentage of detractors (0-6): 6 promoters, 3 passives and 1 detractor out of 10 gives 50.\n' +
      'CSAT is the share of all star ratings that are 4 or 5, counting every area except Wifi.\n' +
      'Repeat Guests counts the phone numbers or emails that appear more than once.\n' +
      'The "vs previous" change compares with the period of the same length just before your From date: for 7 chosen days, the 7 days before them.',
    careful:
      'There is no "vs previous" on All time. Overall Avg uses only three areas, so it can differ from the All-Time, Group Summary and Compare averages, which use seven. ' +
      'Repeat Guests only finds a guest who left the same contact twice within the chosen dates.',
  },
  areas: {
    title: 'Average rating by area',
    shows: 'The average stars, out of 5, for single areas, with the lowest area called out below.',
    from: FILTERED,
    how: 'Each average counts only the guests who rated that area. Tap a card to read the low ratings for it.',
    careful: 'Wifi is never named as the lowest area.',
  },
  stars: {
    title: 'Spread of stars',
    shows: 'For every area, how its ratings split from 1 star to 5 stars.',
    from: FILTERED,
    how: `Each bar is all the ratings for that area, and each part shows its share (parts under 10% are not labelled). The sentence above names the area with the most 1-2 star ratings, among areas with at least ${COMPARE_MIN} ratings.`,
    careful: 'Two areas can have the same average and very different bars: one may have many 1 star ratings hidden by many 5s.',
  },
  splits: {
    title: 'Guest and collection comparisons',
    shows: 'Repeat guests against new guests, and Guest QR against tablet.',
    from: FILTERED,
    how:
      'Each side is the average of all its star ratings except Wifi. "Repeat guest" means the guest answered "Repeat Guest" to how they heard about you; everyone else counts as new. ' +
      '"Guest QR" is what guests sent from the QR code; "Tablet" is everything else. ' +
      `A line appears only when both sides have at least ${COMPARE_MIN} responses.`,
    careful:
      'This "repeat guest" is the guest\'s own answer. The Repeat Guests card is different: it matches phone numbers and emails. A guest who skipped the question counts as new.',
  },
  branches: {
    title: 'Branch Comparison',
    shows: 'Cottages and Tuuti side by side, area by area.',
    from: 'The chosen dates and outlet. The branch and group choices do not apply, so both branches show.',
    how: `Average stars per area. Choose up to ${MAX_AREAS} areas with the buttons above. The number beside each branch is its responses.`,
    careful: 'A branch with no responses is left out. An average from only a few responses can swing a lot.',
  },
  outlets: {
    title: 'Outlet Comparison',
    shows: 'The outlets side by side, area by area.',
    from: 'The chosen dates and branch. The outlet and group choices do not apply, so every outlet shows.',
    how: `Average stars per area. Choose up to ${MAX_AREAS} areas with the buttons above. The number beside each outlet is its responses.`,
    careful: 'An outlet with no responses is left out. An average from only a few responses can swing a lot.',
  },
  allTime: {
    title: 'All-Time Overall Experience',
    shows: 'One long-run score, overall and for each branch and outlet.',
    from: 'Every response ever received. No filter applies.',
    how: 'Each response is averaged across seven areas (all except Wifi), then those are averaged.',
    careful: 'It will not match Overall Avg at the top, which uses three areas and follows your filters.',
    scope: 'none',
  },
  ratingTrend: {
    title: 'Rating Trend',
    shows: 'How ratings move over time.',
    from: `${FILTERED} With All time, the chart goes back up to one year.`,
    how:
      'One point per day (up to 31 days), per week (up to 180 days) or per month, or choose yourself. A week is 7 days counted from the first day shown, not Monday to Sunday. ' +
      `Averages are weighted by the number of ratings. "Overall" is Food, Service and General Ambiance. Show up to ${MAX_AREAS} lines. ` +
      'The dashed line is the overall rating for the period just before, matched first with first.',
    careful: 'A line runs straight across days with no ratings. No dashed line is drawn on All time or when grouped by month.',
  },
  volume: {
    title: 'Feedback Volume',
    shows: 'How many responses came in over time.',
    from: `${FILTERED} With All time, the chart goes back up to one year.`,
    how:
      'A count of responses per day, week or month, grouped the same way as the Rating Trend. The dashed line and the figure under the heading compare with the period just before.',
    careful: 'The first or last bar may cover fewer days than the others, so it can look low.',
  },
  npsTrend: {
    title: 'NPS Trend',
    shows: 'Whether guests are becoming more or less likely to recommend you.',
    from: `Responses with a recommend score. ${FILTERED}`,
    how:
      'For each day, week or month: the percentage of promoters (9-10) minus the percentage of detractors (0-6), from -100 to +100. The dashed line is the period just before.',
    careful: 'A point built on two or three answers can jump from -100 to +100. Check Feedback Volume before reading much into a spike.',
  },
  drivers: {
    title: 'What Drives NPS',
    shows: 'Which areas move most closely with whether guests would recommend you.',
    from: `Responses that have a recommend score and star ratings. ${FILTERED}`,
    how:
      'For each area, we measure how closely its stars rise and fall with the recommend score; a longer bar means a closer link. ' +
      `"Fix first" is an area with a closer link than most and a below-typical score. "Strength" has the closer link without the low score. The rest are "Lower priority", as is any link under ${MIN_LINK}. ` +
      `It needs ${DRIVER_MIN_PAIRS} responses, and an area needs ${DRIVER_MIN_AREA} to be listed.`,
    careful: 'It shows a link, not proof of cause. The tags compare your areas with each other, so one is relatively weak even when all score well.',
  },
  busy: {
    title: 'Busy times',
    shows: 'Which weekdays and hours bring the most feedback, and how it rates.',
    from: FILTERED,
    how:
      `Bars count responses by day and hour in Nairobi time. The line is the average of Food, Service and General Ambiance, drawn only where there are at least ${MIN_FOR_AVERAGE} responses.`,
    careful: 'The time is when the feedback was given, which may be after the meal. These are totals, so a range with two Fridays and one Monday favours Friday.',
  },
  npsBreakdown: {
    title: 'NPS Breakdown',
    shows: 'How many guests are promoters, passives and detractors.',
    from: `Responses with a recommend score. ${FILTERED}`,
    how:
      'Promoters answered 9-10, passives 7-8, detractors 0-6. The score is promoters minus detractors as a percentage of everyone who answered. ' +
      'The word under it: 70 and up is Excellent, 30 and up Great, 0 and up Good, below 0 Needs Improvement.',
    careful: 'Passives do not add to the score but they do lower it, because they are part of the total.',
  },
  howHeard: {
    title: 'How Guests Hear About Us',
    shows: 'Where guests say they heard about you, and how happy each group is.',
    from: FILTERED,
    how:
      'Each answer to the question on the feedback form: how many gave it, their share, average star rating (every area except Wifi) and NPS. ' +
      `A group needs ${MIN_FOR_AVERAGE} responses before an average is shown. "Lowest" marks the group with the lowest average.`,
    careful: 'Guests who skipped the question are not shown, so the counts can add up to less than Total Feedback.',
  },
  source: {
    title: 'How Feedback Was Collected',
    shows: 'Guest QR against tablet: how many came in each way, and how happy those guests are.',
    from: FILTERED,
    how:
      '"Guest QR" is what guests sent from the QR code; "Tablet" is everything else. Average is every star rating except Wifi. ' +
      `A group needs ${MIN_FOR_AVERAGE} responses before an average is shown. Tap a name to read those responses.`,
    careful: 'The two groups may not be the same kind of guest, so a gap does not prove that the method caused it.',
  },
  leaderboard: {
    title: 'Staff Leaderboard',
    shows: 'The ratings from guests who named each staff member.',
    from: `Responses with someone named under "who served you". ${FILTERED}`,
    how:
      'A person\'s score is the average of Food, Service and General Ambiance across their responses, with the number of responses in brackets. ' +
      `Ranking needs at least ${MIN_RATINGS_TO_RANK}. When a guest names several people, each is credited with that full response.`,
    careful: 'The score includes food and ambiance, which a waiter does not fully control. Tables and shifts differ, so small gaps mean little.',
  },
  collection: {
    title: 'Data Collection Volume',
    shows: 'How many responses each staff member collected.',
    from: FILTERED,
    how: 'A count for each signed-in collector. Everything guests send from the QR code is counted together as "Guest (QR)".',
    careful: 'This is who held the device, not who served the guest.',
  },
  contacts: {
    title: 'Guest Contact List',
    shows: 'Guests who left a name, phone number or email.',
    from: FILTERED,
    how:
      '"Repeat" marks a phone number or email that appears more than once within the chosen dates. Different ways of writing one Kenyan number are treated as the same. The CSV button downloads this list.',
    careful: 'These are personal details given voluntarily. Share the download only with people who need it.',
  },
  groups: {
    title: 'Group Summary',
    shows: 'Each event group\'s responses, rating and NPS.',
    from: `Responses tagged with a group. ${FILTERED}`,
    how: 'Avg Rating averages seven areas (all except Wifi) for each response, then averages those. Tap a group to see its feedback.',
    careful: 'This rating uses seven areas, so it will not match Overall Avg at the top, which uses three.',
  },
  themes: {
    title: 'Comment Themes',
    shows: 'What guests write about most, and whether it is unhappy or happy guests saying it.',
    from: `Responses with a written comment. ${FILTERED}`,
    how:
      'Each theme has a list of keywords in English and some Swahili; "clean" also finds "cleaning". One comment can count for several themes.\n' +
      'Mentions is how many comments matched, compared with the period just before when dates are chosen.\n' +
      'Unhappy or happy comes from that guest\'s scores, not the words: unhappy means the response meets your Needs Attention rules in Settings, resolved or not.\n' +
      `Themes with the most unhappy guests come first. Tap one to read its newest ${THEME_SHOW} comments.`,
    careful:
      'Keyword matching is simple: it can miss misspellings and slang, and cannot tell "not clean" from "clean". An area left out of the Needs Attention rules (Wifi, by default) does not make a guest count as unhappy.',
  },
  best: {
    title: 'Best Feedback',
    shows: 'Recent responses where everything was rated well.',
    from: FILTERED,
    how: `Every area the guest rated (Wifi aside) is 4 or 5 stars. The newest ${BEST_LIMIT} are listed.`,
    careful: 'The recommend score and the comment are not checked, so read them too.',
  },
  attention: {
    title: 'Needs Attention',
    shows: 'Unresolved responses with a low rating or recommend score.',
    from: FILTERED,
    how:
      'A response is flagged by the rules in Settings: which areas to watch, how many stars counts as low, and whether a low recommend score counts. ' +
      `Marking one resolved moves it to the resolved list. The newest ${ATTENTION_LIMIT} open ones are listed.`,
    careful: `The banner at the top counts every open one, which can be more than the ${ATTENTION_LIMIT} listed. Changing the rules changes what is flagged, including old feedback.`,
  },
  comments: {
    title: 'Recent Comments',
    shows: 'The latest written comments.',
    from: FILTERED,
    how: `The newest ${COMMENTS_LIMIT} responses that include a comment.`,
    careful: 'Open All Feedback to read older ones.',
  },
  compare: {
    title: 'Compare',
    shows: 'Any two periods, places, groups, times or people side by side.',
    from: 'All feedback, narrowed by the choices on this tab only. The filters at the top do not apply.',
    how:
      'Overall average is all star ratings except Wifi pooled together. NPS and CSAT work as on the headline cards. Needs attention counts open flagged responses. ' +
      'The winning side is highlighted, and the difference is A minus B.',
    careful:
      `Treat a side with under ${LOW_SAMPLE} responses with care. This overall average uses seven areas, so it differs from Overall Avg on the Overview.`,
    scope: 'none',
  },
} satisfies Record<string, HelpEntry>

export type HelpKey = keyof typeof HELP

export const HELP_LINES = [
  ['What it shows', 'shows'],
  ['Where the data comes from', 'from'],
  ["How it's worked out", 'how'],
  ['Watch out for', 'careful'],
] as const
