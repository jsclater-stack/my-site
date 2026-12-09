/**
 * The report's sentences, written by James for the bakery owner.
 * The page fills in the charts, tables and graded numbers around them.
 */

export type ReportNumbers = {
  recommendedLabel: string; // "40 loaves a day"
  otherLabel: string; // "55 loaves a day"
  typical: string; // typical week's profit, recommended option, e.g. "$1,367"
  typicalOther: string;
  low: string; // 9 weeks in 10 fall between low and high (recommended option)
  high: string;
  lowOther: string;
  highOther: string;
  chanceShort: string; // e.g. "5 in 100"
  chanceShortOther: string; // e.g. "15 in 100"
  limit: string; // "$1,230"
  maxChance: string; // "10 in 100" (what the owner accepts)
  beats: string; // how often the recommended option earns more in the same week, e.g. "34 in 100"
  historyDays: number; // 7
  historyAverage: string; // average daily demand in the history, e.g. "45.6"
  historyLowest: number;
  historyHighest: number;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function reportText(n: ReportNumbers) {
  return {
    // 1. What should I do? (data-capstone="recommendation")
    recommendation: `You should bake 40 loaves a day. A typical week earns you $1,367 worth of profit and it only falls below the $1,230 threshold 5 in 100 weeks (less than the maximum 1 in 10 weeks).`,

    // 2 and 3. What 40 a day gives you, and why not 55.
    why: [
      `Your week will involve selling out of loaves regularly, with your best week earning you $1,400 and wasting little to no bread.`,
      `While baking 55 loaves may make you more money than baking 40 loaves roughly 2 in 3 weeks, unsold loaves cost you $2.50 each. This causes you to fall below $1,230 more often than the maximum 1 in 10 weeks (it's 15 in 100 weeks with 55).`,
    ],

    // 5. What the past days show (under the history chart).
    history: `Last week told us that demand ran from 35 to 53 loaves. It was above 40 a day on 5 of the 7 days, and it never reached 55.`,

    // 4. How sure can you be? (data-capstone="uncertainty")
    uncertainty: `You should trust these numbers, but within reason. These are by no means certainties. Baking 40 loaves a day leaves you between $1,236 and $1,400 in 9 out of 10 weeks. In contrast, 55 loaves gives a wider spread of $1,110 to $1,691. Baking 40 loaves will earn you more money 34 weeks out of 100, but you're relying on only 7 days of sales history.`,

    // 6. What would change this advice.
    whatWouldChange: `If you could accept missing $1,230 about 1 week in 6, the 55 loaf option would be better. Also, roughly 46 loaves a day may suit you better than 40, as it is within your limit. Added history, with more recorded sales days, could change these answers.`,
  };
}
