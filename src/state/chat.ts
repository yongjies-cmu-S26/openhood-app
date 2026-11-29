import { ADVISOR_VISITS } from '../data/advisorVisits';
import { VISIT } from '../data/visit';

/** One message in the advisor's text thread with a customer (sent by SMS or email). */
export interface ChatMessage {
  id: string;
  from: 'customer' | 'advisor';
  text: string;
  at: number;
  /** customer messages only: whether the advisor has opened the conversation since it arrived */
  read?: boolean;
  /** an advisor message can carry a link to the customer's inspection or estimate */
  link?: 'inspection' | 'estimate';
  /** voice messages: `text` is the written version sent with the audio (may be empty) */
  kind?: 'voice';
  durationSec?: number;
  /** a real recording (data: URL); a voice message without one is a prepared sample read aloud */
  audioUrl?: string;
}

export type Chats = Record<string, ChatMessage[]>;

const MIN = 60_000;

/** Sample conversations. Priya asks for the estimate before deciding (usability task 11). */
export function createChats(now: number): Chats {
  const chats: Chats = Object.fromEntries(ADVISOR_VISITS.map((visit) => [visit.id, []]));
  chats[VISIT.ro] = [
    { id: 'c-1048-1', from: 'customer', text: 'Hi Alex, could you send me the estimate before I decide? I’m at work and can’t call right now.', at: now - 6 * MIN, read: false },
  ];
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
