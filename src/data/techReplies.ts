import { getFinding } from './findings';
import { formatMoney, sumLines } from './money';
import type { FindingId } from './types';

export const DEFAULT_CHAT_FINDING_ID: FindingId = 'brake-pads';

export interface Reply {
  text: string;
  /** 0 means a text reply; above 0 means a voice note of that length */
  durationSec: number;
}

const tire = getFinding('tire-tread')!;

const REPLIES: Record<FindingId, Record<string, Reply>> = {
  'brake-pads': {
    'Why both pads?': { text: 'Pads are replaced in pairs so both front wheels brake evenly. Replacing one side can make the car pull.', durationSec: 8 },
    'Can it wait?': { text: 'I wouldn’t wait long. At 3 mm the pads are below the 4 mm minimum, and waiting risks damaging the rotor.', durationSec: 10 },
    'What does it cost?': { text: 'Front pads are $260.00 total: $140.00 parts, $100.00 labor and $20.00 tax. You pay at pickup.', durationSec: 9 },
  },
  'tire-tread': {
    'Why replace the tire?': { text: `${tire.whatIsWrong} ${tire.impact}`, durationSec: 9 },
    'Can it wait?': { text: tire.recommendation, durationSec: 5 },
    'What does it cost?': {
      text: `The rear right tire replacement is ${formatMoney(sumLines(tire.costLines))} total, including the tire, labor and tax. You pay at pickup.`,
      durationSec: 9,
    },
  },
};

export const GENERIC_REPLY: Reply = {
  text: 'Thanks, I’ll answer as soon as I’m off the lift. Usually within 15 minutes.',
  durationSec: 0,
};

export function suggestedQuestions(findingId: FindingId): string[] {
  return Object.keys(REPLIES[findingId]);
}

export function replyFor(findingId: FindingId, question: string): Reply {
  const replies = REPLIES[findingId];
  return Object.hasOwn(replies, question) ? replies[question] : GENERIC_REPLY;
}
