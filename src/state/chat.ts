import { ADVISOR_VISITS, type AdvisorVisit } from '../data/advisorVisits';
import { formatMoney } from '../data/money';
import { VISIT } from '../data/visit';

/** One message in the advisor's text thread with a customer (sent by SMS or email). */
export interface ChatMessage {
  id: string;
  from: 'customer' | 'advisor';
  text: string;
  at: number;
  /** customer messages only: whether the advisor has opened the conversation since it arrived */
  read?: boolean;
  /** an advisor message can carry a link to the customer's inspection or estimate, or both ('update') */
  link?: 'inspection' | 'estimate' | 'update';
  /** customer messages: a reply the advisor can start from (pre-filled in the message box) */
  suggestedReply?: string;
  /** voice messages: `text` is the written version sent with the audio (may be empty) */
  kind?: 'voice';
  durationSec?: number;
  /** a real recording (data: URL); a voice message without one is a prepared sample read aloud */
  audioUrl?: string;
}

export type Chats = Record<string, ChatMessage[]>;

const MIN = 60_000;

export function suggestedAdvisorReply(last: ChatMessage | undefined): string {
  if (last?.from !== 'customer' || !last.suggestedReply) return '';
  // Older demo sessions stored the generated estimate suggestion with a whole-dollar price.
  return last.suggestedReply.replace(
    /^(Of course\. You can review the \$[\d,]+)( estimate in your inspection link before deciding\.)$/,
    '$1.00$2',
  );
}

function joinTitles(titles: string[]): string {
  return titles.length <= 1 ? titles.join('') : titles.slice(0, -1).join(', ') + ' and ' + titles[titles.length - 1];
}

/** The inspection-ready text the advisor sends (frame 16), e.g. “…The front brake pads need attention, and the rear tire tread should be planned soon.” */
export function updateMessageText(visit: AdvisorVisit): string {
  const first = visit.customer.split(' ')[0];
  const lower = (titles: string[]) => joinTitles(titles.map((title) => title.toLowerCase()));
  const attention = visit.findings.filter((finding) => finding.status === 'attention').map((finding) => finding.title);
  const soon = visit.findings.filter((finding) => finding.status === 'soon').map((finding) => finding.title);
  const parts = [
    attention.length ? `the ${lower(attention)} ${attention.length === 1 && !attention[0].endsWith('s') ? 'needs' : 'need'} attention` : '',
    soon.length ? `the ${lower(soon)} should be planned soon` : '',
  ].filter(Boolean).join(', and ');
  const summary = parts ? ' ' + parts.charAt(0).toUpperCase() + parts.slice(1) + '.' : '';
  return `Hi ${first}, your inspection is ready.${summary} Open the links to see the findings, explanations and repair options.`;
}

/** Messages added when the advisor sends a visit's update: the update itself and, for Priya, her reply (usability task 11). */
export function messagesForSentUpdate(visit: AdvisorVisit, sentAt: number, existing: ChatMessage[] = []): ChatMessage[] {
  const messages: ChatMessage[] = [{ id: 'u-' + visit.id + '-' + sentAt, from: 'advisor', text: updateMessageText(visit), at: sentAt, link: 'update' }];
  // Priya replies to her first update only; a resent update doesn't repeat her question.
  if (visit.id === VISIT.ro && !existing.some((message) => message.from === 'customer')) {
    const total = visit.findings.reduce((sum, finding) => sum + finding.cost, 0);
    messages.push({
      id: 'r-' + visit.id + '-' + sentAt, from: 'customer', at: sentAt + 1000, read: false,
      text: 'Thanks, Alex. Could you send me the estimate before I decide?',
      suggestedReply: `Of course. You can review the ${formatMoney(total)} estimate in your inspection link before deciding.`,
    });
  }
  return messages;
}

/** Sample conversations for visits already in progress. Priya's conversation starts when her update is sent. */
export function createChats(now: number): Chats {
  const chats: Chats = Object.fromEntries(ADVISOR_VISITS.map((visit) => [visit.id, []]));
  chats['RO-1050'] = [
    { id: 'c-1050-1', from: 'customer', text: 'Is it safe to wait until next week for the rear brakes?', at: now - 14 * MIN, read: false },
  ];
  chats['RO-1043'] = [
    { id: 'c-1043-1', from: 'advisor', text: 'Hi James, the front brake pads are going on now. I’ll text you when your Escape is ready.', at: now - 50 * MIN },
    { id: 'c-1043-2', from: 'customer', text: 'Thanks, Alex!', at: now - 47 * MIN, read: true },
  ];
  return chats;
}

export function unreadCount(messages: ChatMessage[] | undefined): number {
  return (messages ?? []).filter((message) => message.from === 'customer' && !message.read).length;
}

export function markRead(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) => (message.from === 'customer' && !message.read ? { ...message, read: true } : message));
}
