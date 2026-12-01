export const SUGGESTED = ['Why both pads?', 'Can it wait?', 'What does it cost?'] as const;

export interface Reply {
  text: string;
  /** 0 means a text reply; above 0 means a voice note of that length */
  durationSec: number;
}

const REPLIES: Record<string, Reply> = {
  'Why both pads?': { text: 'Pads are replaced in pairs so both front wheels brake evenly. Replacing one side can make the car pull.', durationSec: 8 },
  'Can it wait?': { text: 'I wouldn’t wait long. At 3 mm the pads are below the 4 mm minimum, and waiting risks damaging the rotor.', durationSec: 10 },
  'What does it cost?': { text: 'Front pads are $260.00 total: $140.00 parts, $100.00 labor and $20.00 tax. You pay at pickup.', durationSec: 9 },
};

export const GENERIC_REPLY: Reply = {
  text: 'Thanks, I’ll answer as soon as I’m off the lift. Usually within 15 minutes.',
  durationSec: 0,
};

export function replyFor(question: string): Reply {
  return REPLIES[question] ?? GENERIC_REPLY;
}
