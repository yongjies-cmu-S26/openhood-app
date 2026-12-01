import type { Decision, Decisions, FindingId, Message } from '../data/types';
import { getAdvisorVisit } from '../data/advisorVisits';
import { VISIT } from '../data/visit';
import { createChats, markRead, messagesForSentUpdate, type ChatMessage, type Chats } from './chat';
import { confirmDecisions, createWorkflow, currentConfirmation, reopenDecisions, sendInspectionUpdate, type Camera, type CameraOutage, type LiveSession, type Workflow } from './workflow';

export interface State {
  decisions: Decisions;
  messages: Message[];
  seen: FindingId[];
  workflow: Workflow;
  live: LiveSession;
  /** advisor ↔ customer text threads, keyed by visit (repair order) id */
  chats: Chats;
}

export type Action =
  | { type: 'decide'; id: FindingId; decision: Decision | null }
  | { type: 'approveUndecided'; ids: FindingId[] }
  | { type: 'addMessage'; message: Message }
  | { type: 'markSeen'; id: FindingId }
  | { type: 'send-inspection-update'; id: string; at: number }
  | { type: 'confirm-decisions'; at: number }
  | { type: 'reopen-decisions'; at: number }
  | { type: 'read-advisor-notifications' }
  | { type: 'send-advisor-message'; visitId: string; message: ChatMessage }
  | { type: 'read-customer-messages'; visitId: string }
  | { type: 'select-camera'; camera: Camera }
  | { type: 'record-camera-outage'; outage: CameraOutage }
  | { type: 'reset'; at?: number };

export const SEED_MESSAGES: Message[] = [
  { id: 'seed-1', from: 'customer', kind: 'text', text: 'Hi Miguel, I have a question about the front pads.', at: '11:28 AM' },
  {
    id: 'seed-2',
    from: 'technician',
    kind: 'voice',
    text: 'The front pads are worn thin. Replacing both front pads helps restore consistent braking.',
    at: '11:31 AM',
    durationSec: 7,
  },
];

export const initialState: State = {
  decisions: {},
  messages: SEED_MESSAGES,
  seen: [],
  workflow: createWorkflow(Date.now()),
  live: { camera: 'overview', outages: [] },
  chats: createChats(Date.now()),
};

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'decide': {
      if (currentConfirmation(state.workflow)) return state;
      const decisions: Decisions = { ...state.decisions };
      if (action.decision === null) delete decisions[action.id];
      else decisions[action.id] = action.decision;
      return { ...state, decisions };
    }
    case 'approveUndecided': {
      if (currentConfirmation(state.workflow)) return state;
      const decisions = { ...state.decisions };
      for (const id of action.ids) {
        if (!decisions[id]) decisions[id] = 'approved';
      }
      return { ...state, decisions };
    }
    case 'addMessage':
      return { ...state, messages: [...state.messages, action.message] };
    case 'markSeen':
      return state.seen.includes(action.id) ? state : { ...state, seen: [...state.seen, action.id] };
    case 'send-inspection-update': {
      const workflow = sendInspectionUpdate(state.workflow, action.id, action.at);
      if (workflow === state.workflow) return state;
      const visit = getAdvisorVisit(action.id)!;
      return { ...state, workflow, chats: { ...state.chats, [action.id]: [...(state.chats[action.id] ?? []), ...messagesForSentUpdate(visit, action.at, state.chats[action.id])] } };
    }
    case 'confirm-decisions': {
      const workflow = confirmDecisions(state.workflow, state.decisions, action.at);
      return workflow === state.workflow ? state : { ...state, workflow };
    }
    case 'reopen-decisions': {
      const workflow = reopenDecisions(state.workflow, action.at);
      if (workflow === state.workflow) return state;
      // The shop hears about it the same way as any customer message: in the advisor's chat, unread.
      const message: ChatMessage = {
        id: 'reopen-' + action.at, from: 'customer', at: action.at, read: false,
        text: 'I’d like to change my repair decisions. Please hold the approved work until I confirm again.',
      };
      const chat = state.chats[VISIT.ro] ?? [];
      return { ...state, workflow, chats: { ...state.chats, [VISIT.ro]: [...chat, message] } };
    }
    case 'read-advisor-notifications':
      return {
        ...state,
        workflow: {
          ...state.workflow,
          notifications: state.workflow.notifications.map((notification) => ({ ...notification, unread: false })),
        },
        chats: Object.fromEntries(Object.entries(state.chats).map(([id, messages]) => [id, markRead(messages)])),
      };
    case 'send-advisor-message':
      return { ...state, chats: { ...state.chats, [action.visitId]: [...(state.chats[action.visitId] ?? []), action.message] } };
    case 'read-customer-messages': {
      const messages = state.chats[action.visitId];
      if (!messages || !messages.some((message) => message.from === 'customer' && !message.read)) return state;
      return { ...state, chats: { ...state.chats, [action.visitId]: markRead(messages) } };
    }
    case 'select-camera':
      return { ...state, live: { ...state.live, camera: action.camera } };
    case 'record-camera-outage':
      return { ...state, live: { ...state.live, outages: [...state.live.outages, action.outage] } };
    case 'reset':
      return action.at === undefined ? initialState : { ...initialState, workflow: createWorkflow(action.at), chats: createChats(action.at) };
  }
}
