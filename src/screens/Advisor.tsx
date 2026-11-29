import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdvisorFindings } from '../components/AdvisorFindings';
import { Button } from '../components/Button';
import { EvidenceDiagram } from '../components/EvidenceDiagram';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { OpenHoodLogo } from '../components/OpenHoodLogo';
import { StatusChip } from '../components/StatusChip';
import { useToast } from '../components/Toast';
import { ADVISOR_VISITS, getAdvisorVisit, inspectionUpdateLinks, STATUS_LABELS, VISIT_STATUSES, type AdvisorVisit } from '../data/advisorVisits';
import { FINDINGS } from '../data/findings';
import { formatMoney } from '../data/money';
import { VISIT } from '../data/visit';
import { useVisit } from '../state/VisitContext';
import { unreadCount, type ChatMessage } from '../state/chat';
import { RecordingBar } from '../components/RecordingBar';
import { VoiceNote } from '../components/VoiceNote';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { visitDecisionRecord, type AdvisorNotification, type DecisionRecord, type VisitProgress } from '../state/workflow';
import type { Decision } from '../data/types';

const LATE_WAIT_MINUTES = 40;
const LAST_ADVISOR_TOAST_KEY = 'openhood.last-advisor-toast';

function waitingTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? hours + ' hr ' + (minutes % 60) + ' min' : minutes + ' min';
}

function Timestamp({ at }: { at: number }) {
  const date = new Date(at);
  return <time dateTime={date.toISOString()}>{date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>;
}

/** Finding titles mapped to the customer's decision, for AdvisorFindings. */
function decisionsByTitle(record: DecisionRecord | null): Partial<Record<string, Decision>> | undefined {
  if (!record) return undefined;
  return Object.fromEntries(FINDINGS.filter(({ id }) => record.decisions[id]).map(({ id, title }) => [title, record.decisions[id]]));
}

function CustomerDecisions({ record, customer }: { record: DecisionRecord; customer: string }) {
  const approved = FINDINGS.filter(({ id }) => record.decisions[id] === 'approved');
  const declined = FINDINGS.filter(({ id }) => record.decisions[id] === 'declined');
  return (
    <section className="oh-panel stack" aria-label="Customer decisions">
      <h2 className="oh-h3">Customer decisions</h2>
      <p className="oh-small">{customer} confirmed at <Timestamp at={record.confirmedAt} />.</p>
      <p className="oh-small">Approved repairs · {approved.map(({ title }) => title).join(', ') || 'None'}</p>
      {declined.length > 0 && <p className="oh-small">Declined repairs · {declined.map(({ title }) => title).join(', ')}</p>}
      <div className="oh-total">
        <span className="oh-h3">Approved total</span>
        <span className="oh-price">{formatMoney(record.approvedAmount)}</span>
      </div>
    </section>
  );
}

function AdvisorNotifications({ notifications, onRead }: { notifications: AdvisorNotification[]; onRead: () => void }) {
  const { state } = useVisit();
  const questions = ADVISOR_VISITS.flatMap((visit) => (state.chats[visit.id] ?? [])
    .filter((message) => message.from === 'customer' && !message.read)
    .map((message) => ({ visit, message })));
  return (
    <section className="advisor-notifications oh-panel stack" aria-label="Advisor notifications">
      <div className="advisor-heading">
        <h2 className="oh-h2">Notifications</h2>
        <Button variant="secondary" disabled={!notifications.some(({ unread }) => unread) && questions.length === 0} onClick={onRead}>
          Mark all as read
        </Button>
      </div>
      {questions.length > 0 && (
        <ul className="advisor-notification-list" aria-label="New customer messages">
          {questions.map(({ visit, message }) => (
            <li key={message.id}>
              <div className="advisor-heading">
                <Link to={'/advisor/' + visit.id + '/chat'} className="oh-h3 oh-plain-link">{visit.customer} sent a message</Link>
                <span className="oh-tag oh-tag--outline">Unread</span>
              </div>
              <p className="oh-small">“{message.text}” · <Timestamp at={message.at} /></p>
            </li>
          ))}
        </ul>
      )}
      {notifications.length === 0 ? (
        questions.length === 0 && <p className="oh-small">Customer decisions and messages will appear here.</p>
      ) : (
        <ul className="advisor-notification-list">
          {notifications.map(({ id, record, unread }) => {
            const approved = FINDINGS.filter(({ id }) => record.decisions[id] === 'approved');
            const declined = FINDINGS.filter(({ id }) => record.decisions[id] === 'declined');
            return (
              <li key={id}>
                <div className="advisor-heading">
                  <Link to={'/advisor/' + VISIT.ro} className="oh-h3 oh-plain-link">{VISIT.customerName} confirmed repair decisions</Link>
                  {unread && <span className="oh-tag oh-tag--outline">Unread</span>}
                </div>
                <p className="oh-small">Approved {formatMoney(record.approvedAmount)} · <Timestamp at={record.confirmedAt} /></p>
                <p className="oh-small">Approved repairs · {approved.map(({ title }) => title).join(', ') || 'None'}</p>
                {declined.length > 0 && <p className="oh-small">Declined repairs · {declined.map(({ title }) => title).join(', ')}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function VisitCard({ visit, progress, now, primary, record, newMessages }: { visit: AdvisorVisit; progress: VisitProgress; now: number; primary: boolean; record: DecisionRecord | null; newMessages: number }) {
  const actionLabel = progress.status === 'needs-update' ? 'Review update' : 'View visit';
  const minutes = Math.max(0, Math.floor((now - progress.enteredAt) / 60_000));
  const late = minutes >= LATE_WAIT_MINUTES;

  return (
    <article className="oh-wo advisor-visit-card">
      <div className="oh-wo__head">
        <span>{visit.id}</span>
        <span className="oh-tag">{visit.bay}</span>
      </div>
      <div className="oh-wo__body">
        <h3 className="oh-h3">{visit.customer}</h3>
        <p className="oh-small">{visit.vehicle}</p>
        {newMessages > 0 && (
          <Link className="advisor-new-message" to={'/advisor/' + visit.id + '/chat'}>
            <Icon name="chat" size={16} /> {newMessages === 1 ? '1 new message' : newMessages + ' new messages'}
          </Link>
        )}
        <AdvisorFindings findings={visit.findings} status={progress.status} decisions={decisionsByTitle(record)} />
        {record && (
          <p className="oh-small advisor-decision-summary">
            {record.approvedAmount > 0 ? formatMoney(record.approvedAmount) + ' approved' : 'No repairs approved'} · confirmed <Timestamp at={record.confirmedAt} />
          </p>
        )}
      </div>
      <div className="oh-wo__foot">
        <span className={late ? 'oh-wait oh-wait--late' : 'oh-wait'}>
          <Icon name="clock" size={16} /> {late ? 'Long wait · ' : 'Waiting '}{waitingTime(minutes)}
        </span>
        <Button
          variant={primary ? 'primary' : 'secondary'}
          to={'/advisor/' + visit.id}
          aria-label={actionLabel + ' for ' + visit.customer}
          small
        >
          {actionLabel}
        </Button>
      </div>
    </article>
  );
}

function AdvisorBreadcrumbs({ current, visitId }: { current: string; visitId?: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="oh-crumbs">
        <li><Link className="oh-plain-link" to="/advisor">Advisor dashboard</Link></li>
        {visitId && <li><Link className="oh-plain-link" to={'/advisor/' + visitId}>{visitId}</Link></li>}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}

function ChatButton({ visit, unread }: { visit: AdvisorVisit; unread: number }) {
  const first = visit.customer.split(' ')[0];
  return (
    <Button variant="dark" to={'/advisor/' + visit.id + '/chat'} aria-label={'Chat with ' + first + (unread ? ' (' + unread + ' new)' : '')}>
      <Icon name="chat" size={18} /> Chat with customer
      {unread > 0 && <span className="oh-count" aria-hidden="true">{unread}</span>}
    </Button>
  );
}

const QUICK_REPLIES: { label: string; text: (first: string) => string; link?: ChatMessage['link'] }[] = [
  { label: 'Send estimate link', text: (first) => `Here’s your estimate, ${first}. You can approve or decline each repair there:`, link: 'estimate' },
  { label: 'Send inspection link', text: () => 'Here are the photos and notes from the inspection:', link: 'inspection' },
  { label: 'I’ll text when it’s ready', text: (first) => `Thanks, ${first}. I’ll text you as soon as your car is ready.` },
];

function ChatBubble({ message, visit }: { message: ChatMessage; visit: AdvisorVisit }) {
  const mine = message.from === 'advisor';
  const links = inspectionUpdateLinks(visit.id);
  return (
    <div className={'oh-bubble ' + (mine ? 'oh-bubble--me' : 'oh-bubble--them')}>
      <span className="oh-bubble__who">{mine ? 'You' : visit.customer} · <Timestamp at={message.at} /></span>
      {message.kind === 'voice' ? (
        <>
          <VoiceNote durationSec={message.durationSec ?? 6} audioUrl={message.audioUrl} speakText={message.audioUrl ? undefined : message.text} />
          {message.text
            ? <span className="bubble-text bubble-transcript">“{message.text}”</span>
            : <span className="advisor-chat-sent">Voice message · no written version</span>}
        </>
      ) : (
        <span className="bubble-text">{message.text}</span>
      )}
      {message.link && (
        <Link className="advisor-chat-link" to={message.link === 'estimate' ? links.estimate : links.inspection}>
          {message.link === 'estimate' ? 'Open estimate' : 'Open inspection'}
        </Link>
      )}
      {mine && <span className="advisor-chat-sent"><Icon name="check" size={14} /> Sent by {visit.channel === 'SMS' ? 'SMS' : 'email'}</span>}
    </div>
  );
}

function VisitChat({ visit, progress }: { visit: AdvisorVisit; progress: VisitProgress }) {
  const { state, dispatch } = useVisit();
  const showToast = useToast();
  const [draft, setDraft] = useState('');
  const [micNote, setMicNote] = useState<string | null>(null);
  const messages = state.chats[visit.id] ?? [];
  const voice = useVoiceRecorder(
    ({ audioUrl, durationSec }) => {
      sendVoice({ audioUrl, durationSec, text: draft.trim() });
      setDraft('');
    },
    () => setMicNote('That recording couldn’t be saved. Please try again.'),
  );
  const unread = unreadCount(messages);
  const first = visit.customer.split(' ')[0];
  const total = visit.findings.reduce((amount, finding) => amount + finding.cost, 0);

  useEffect(() => {
    if (unread > 0) dispatch({ type: 'read-customer-messages', visitId: visit.id });
  }, [unread, visit.id, dispatch]);

  function send(text: string, link?: ChatMessage['link']) {
    const clean = text.trim();
    if (!clean) return;
    const at = Date.now();
    dispatch({ type: 'send-advisor-message', visitId: visit.id, message: { id: 'a-' + at + '-' + messages.length, from: 'advisor', text: clean, at, link } });
    showToast('Message sent to ' + first + ' by ' + (visit.channel === 'SMS' ? 'SMS' : 'email'));
  }

  function sendVoice(voiceMessage: { text: string; durationSec: number; audioUrl?: string }) {
    const at = Date.now();
    dispatch({ type: 'send-advisor-message', visitId: visit.id, message: { id: 'a-' + at + '-' + messages.length, from: 'advisor', kind: 'voice', at, ...voiceMessage } });
    showToast('Voice message sent to ' + first + ' by ' + (visit.channel === 'SMS' ? 'SMS' : 'email'));
  }

  async function startRecording() {
    setMicNote(null);
    const result = await voice.start();
    if (result === 'unsupported') {
      // No microphone here: send the prepared voice reply (read aloud, with its written version).
      sendVoice({ text: `Hi ${first}, it’s ${VISIT.advisor} from the shop. Your estimate is ready. Each repair has photos and a price, and you can approve or decline them one by one.`, durationSec: 9 });
      setMicNote('Recording isn’t available in this browser, so the prepared voice reply was sent.');
    } else if (result === 'blocked') {
      setMicNote('Microphone access was blocked. Allow the microphone for this site to record, or type your reply.');
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(draft);
    setDraft('');
  }

  return (
    <>
      <AdvisorBreadcrumbs visitId={visit.id} current={'Chat with ' + first} />
      <div className="page-head">
        <h1 className="oh-h1">Chat with {first}</h1>
        <p className="oh-small">{visit.customer} · {visit.vehicle} · Replies go to {first} by {visit.channel === 'SMS' ? 'SMS' : 'email'}</p>
      </div>
      <div className="advisor-detail-grid">
        <div className="stack">
          <section className="oh-panel stack" aria-label="Customer and visit context">
            <h2 className="oh-h3">Customer and visit context</h2>
            <div className="oh-cluster">
              <span className="oh-tag oh-tag--outline">{visit.id}</span>
              <span className="oh-tag oh-tag--outline">{visit.bay}</span>
            </div>
            <p className="oh-small">Preferred channel · {visit.channel}</p>
            <StatusChip tone={progress.status === 'repair' || progress.status === 'pickup' ? 'ok' : 'info'} label={STATUS_LABELS[progress.status]} />
          </section>
          <section className="oh-panel stack" aria-label="Estimate">
            <h2 className="oh-h3">Estimate</h2>
            <AdvisorFindings findings={visit.findings} status={progress.status} />
            <div className="oh-total">
              <span className="oh-h3">Estimate total</span>
              <span className="oh-price">{formatMoney(total)}</span>
            </div>
          </section>
        </div>
        <section className="oh-panel stack advisor-chat" aria-label={'Conversation with ' + visit.customer}>
          <div className="chat-log" role="log" aria-live="polite">
            {messages.length === 0
              ? <p className="oh-small">No messages yet. Start the conversation below.</p>
              : messages.map((message) => <ChatBubble key={message.id} message={message} visit={visit} />)}
          </div>
          <div className="oh-cluster" aria-label="Prepared replies">
            {QUICK_REPLIES.map((reply) => (
              <button key={reply.label} type="button" className="oh-chip" onClick={() => send(reply.text(first), reply.link)}>
                {reply.label}
              </button>
            ))}
          </div>
          {voice.recordingSec !== null ? (
            <RecordingBar sec={voice.recordingSec} onCancel={() => voice.stop(false)} onSend={() => voice.stop(true)} sendLabel="Send voice message" />
          ) : (
            <form className="composer" onSubmit={onSubmit}>
              <input aria-label={'Message to ' + first} placeholder={'Write to ' + first + '…'} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <button type="button" className="oh-btn oh-btn--secondary oh-btn--icon" aria-label="Record a voice message" onClick={startRecording}>
                <Icon name="mic" size={18} />
              </button>
              <button type="submit" className="oh-btn oh-btn--primary oh-btn--icon" aria-label="Send message" disabled={!draft.trim()}>
                <Icon name="send" size={18} />
              </button>
            </form>
          )}
          {micNote && <p className="oh-small" role="alert">{micNote}</p>}
          <p className="oh-caption">
            {voice.recordingSec !== null
              ? (draft.trim() ? `Written version sent with it: “${draft.trim()}” · ` : 'Tip: type a written version before recording so the customer can read it too · ')
              : 'Type first, then record, to send a written version with a voice message · '}
            Simulated {visit.channel} · No message leaves this device
          </p>
        </section>
      </div>
    </>
  );
}

function VisitDetails({ visit, progress }: { visit: AdvisorVisit; progress: VisitProgress }) {
  const { state, dispatch } = useVisit();
  const record = visitDecisionRecord(state.workflow, visit.id);
  const links = progress.update?.links ?? inspectionUpdateLinks(visit.id);
  const total = visit.findings.reduce((amount, finding) => amount + finding.cost, 0);
  const maySend = progress.status === 'needs-update';

  function sendUpdate() {
    dispatch({ type: 'send-inspection-update', id: visit.id, at: Date.now() });
  }

  return (
    <>
      <AdvisorBreadcrumbs current={visit.id} />
      <div className="advisor-heading">
        <div className="page-head">
          <h1 className="oh-h1">{maySend ? 'Send customer update' : 'Visit details'}</h1>
          <p className="oh-small">{visit.customer} · {visit.vehicle}</p>
        </div>
        <ChatButton visit={visit} unread={unreadCount(state.chats[visit.id])} />
      </div>
      <div className="advisor-detail-grid">
        <div className="stack">
          <section className="oh-panel stack" aria-label="Customer and visit context">
            <h2 className="oh-h3">Customer and visit context</h2>
            <div className="oh-cluster">
              <span className="oh-tag oh-tag--outline">{visit.id}</span>
              <span className="oh-tag oh-tag--outline">{visit.bay}</span>
            </div>
            <p className="oh-small">Preferred channel · {visit.channel}</p>
            <StatusChip tone={progress.status === 'repair' || progress.status === 'pickup' ? 'ok' : 'info'} label={STATUS_LABELS[progress.status]} />
          </section>
          <section className="oh-panel stack" aria-label="Customer message preview">
            <h2 className="oh-h3">Inspection ready</h2>
            <p className="oh-small">Hi {visit.customer.split(' ')[0]}, your inspection is ready. Open the links to see the findings and review your estimate.</p>
            <Link className="oh-plain-link" to={links.inspection}>Open customer inspection</Link>
            <Link className="oh-plain-link" to={links.estimate}>Open customer estimate</Link>
            <p className="oh-caption">Simulated {visit.channel} · No message leaves this device</p>
            {maySend && <Button block onClick={sendUpdate}>Send update to {visit.customer.split(' ')[0]}</Button>}
          </section>
          {progress.update && (
            <Notice title={progress.update.channel + ' update delivered · Demo'}>
              <p className="oh-small">Sent at <Timestamp at={progress.update.sentAt} />.</p>
              <p className="oh-small">Approval status · {STATUS_LABELS[progress.status]}</p>
              <p className="oh-small">Delivered doesn’t mean approved. {visit.customer.split(' ')[0]} can reply with questions in the chat.</p>
            </Notice>
          )}
          {record && <CustomerDecisions record={record} customer={visit.customer} />}
        </div>
        <div className="stack">
          <section className="oh-panel stack" aria-label="Inspection summary">
            <h2 className="oh-h3">Inspection summary</h2>
            <AdvisorFindings findings={visit.findings} status={progress.status} showNotes decisions={decisionsByTitle(record)} />
            <div className="oh-total">
              <span className="oh-h3">Estimate total</span>
              <span className="oh-price">{formatMoney(total)}</span>
            </div>
          </section>
          {visit.id === VISIT.ro && (
            <section className="oh-panel stack" aria-label="Inspection evidence">
              <h2 className="oh-h3">Evidence</h2>
              <div className="advisor-evidence">
                {FINDINGS.map((finding) => (
                  <figure key={finding.id}>
                    <figcaption className="oh-label">{finding.title}</figcaption>
                    <EvidenceDiagram id={finding.id} />
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export default function Advisor({ chat = false }: { chat?: boolean }) {
  const { visitId } = useParams();
  const { state, dispatch } = useVisit();
  const showToast = useToast();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const { visits, notifications } = state.workflow;
  const unreadMessages = ADVISOR_VISITS.reduce((sum, { id }) => sum + unreadCount(state.chats[id]), 0);
  const unread = notifications.filter((notification) => notification.unread).length + unreadMessages;
  const latestUnread = notifications.find((notification) => notification.unread);
  const latestRecord = latestUnread?.record;
  const notificationKey = latestUnread ? latestUnread.id + ':' + latestUnread.record.confirmedAt : '';
  const approvedTitles = latestRecord ? FINDINGS.filter(({ id }) => latestRecord.decisions[id] === 'approved').map(({ title }) => title.toLowerCase()) : [];
  const notificationText = latestRecord
    ? VISIT.customerName + (approvedTitles.length ? ' approved ' + approvedTitles.join(' and ') : ' declined all repairs') + ' · ' + formatMoney(latestRecord.approvedAmount)
    : '';
  const pendingUpdates = ADVISOR_VISITS.filter(({ id }) => visits[id].status === 'needs-update').length;
  const sortedVisits = [...ADVISOR_VISITS].sort((a, b) => visits[a.id].enteredAt - visits[b.id].enteredAt);
  const priorityVisitId = sortedVisits.find(({ id }) => visits[id].status === 'needs-update')?.id;
  const visit = getAdvisorVisit(visitId);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notificationKey) return;
    try {
      if (sessionStorage.getItem(LAST_ADVISOR_TOAST_KEY) === notificationKey) return;
      sessionStorage.setItem(LAST_ADVISOR_TOAST_KEY, notificationKey);
    } catch {
      // The notification remains available from the bell when session storage is blocked.
    }
    showToast(notificationText);
  }, [notificationKey, notificationText, showToast]);

  return (
    <div className="oh-app oh-desk advisor">
      <header className="oh-topbar advisor-top">
        <div className="advisor-top-inner">
          <div className="advisor-brand">
            <OpenHoodLogo to="/advisor" label="OpenHood advisor dashboard" />
            <span className="oh-topbar__section">Service desk</span>
          </div>
          <div className="oh-topbar__end advisor-top-actions">
            <span className="advisor-account">{VISIT.advisor} · Service advisor</span>
            <nav aria-label="Workspace navigation">
              <Link className="oh-plain-link" to="/">Customer view</Link>
            </nav>
            <Button
              variant="dark"
              className="advisor-bell oh-btn--icon"
              aria-label={'Notifications (' + unread + ' unread)'}
              aria-controls="advisor-notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <Icon name="bell" />
              {unread > 0 && <span className="oh-count" aria-hidden="true">{unread}</span>}
            </Button>
          </div>
        </div>
      </header>
      <main className="oh-desk__main advisor-main">
        <div id="advisor-notifications" hidden={!notificationsOpen}>
          {notificationsOpen && (
            <AdvisorNotifications notifications={notifications} onRead={() => dispatch({ type: 'read-advisor-notifications' })} />
          )}
        </div>
        {visit && chat ? (
          <VisitChat visit={visit} progress={visits[visit.id]} />
        ) : visit ? (
          <VisitDetails visit={visit} progress={visits[visit.id]} />
        ) : visitId ? (
          <>
            <AdvisorBreadcrumbs current="Visit not found" />
            <Notice title="Visit not found">Choose an active visit from the dashboard.</Notice>
          </>
        ) : (
          <>
            <div className="advisor-heading advisor-board-heading">
              <div className="page-head">
                <h1 className="oh-h1">Advisor dashboard</h1>
                <p className="oh-small">Keep customers informed and repairs moving.</p>
              </div>
              <div className="oh-cluster">
                <span className="oh-tag oh-tag--outline">{ADVISOR_VISITS.length} active visits</span>
                <span className="oh-tag">{pendingUpdates} {pendingUpdates === 1 ? 'update' : 'updates'} to send</span>
              </div>
            </div>
            <div className="advisor-sort oh-caption"><Icon name="clock" size={16} /> Longest waiting first</div>
            <div className="oh-board advisor-board">
              {VISIT_STATUSES.map((status) => {
                const lane = sortedVisits.filter(({ id }) => visits[id].status === status);
                return (
                  <section key={status} className={'advisor-lane advisor-lane--' + status} aria-labelledby={'lane-' + status}>
                    <div className="advisor-lane-heading">
                      <h2 className="oh-h3" id={'lane-' + status}>{STATUS_LABELS[status]}</h2>
                      <span className="oh-tag" aria-label={lane.length + ' visits'}>{lane.length}</span>
                    </div>
                    {lane.length ? lane.map((entry) => <VisitCard key={entry.id} visit={entry} progress={visits[entry.id]} now={now} primary={entry.id === priorityVisitId} record={visitDecisionRecord(state.workflow, entry.id)} newMessages={unreadCount(state.chats[entry.id])} />)
                      : <p className="oh-small advisor-empty">No visits in this status.</p>}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </main>
      <footer className="advisor-footer oh-caption">
        <div className="advisor-footer-inner">Demo data · Sample visits and estimates · No messages are sent</div>
      </footer>
    </div>
  );
}
