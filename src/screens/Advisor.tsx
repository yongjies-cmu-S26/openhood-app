import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdvisorFindings } from '../components/AdvisorFindings';
import { Button } from '../components/Button';
import { EvidenceDiagram } from '../components/EvidenceDiagram';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { OpenHoodLogo } from '../components/OpenHoodLogo';
import { STATUS_LABEL, StatusChip } from '../components/StatusChip';
import { useToast } from '../components/Toast';
import { ADVISOR_VISITS, getAdvisorVisit, inspectionUpdateLinks, STATUS_LABELS, VISIT_STATUSES, type AdvisorVisit } from '../data/advisorVisits';
import { FINDINGS } from '../data/findings';
import { formatMoney } from '../data/money';
import { VISIT } from '../data/visit';
import { useVisit } from '../state/VisitContext';
import { unreadCount, updateMessageText, type ChatMessage } from '../state/chat';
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

function initials(name: string): string {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

/** “8 active visits · 2 updates to send · Mon, Nov 9 · 11:30 AM”, top right on advisor pages (frames 16, 17, 16b). */
function DeskMeta() {
  const { state } = useVisit();
  const pending = ADVISOR_VISITS.filter(({ id }) => state.workflow.visits[id].status === 'needs-update').length;
  const now = new Date();
  return (
    <p className="advisor-desk-meta oh-caption">
      <span>{ADVISOR_VISITS.length} active visits</span>
      <Link className="advisor-desk-meta__link" to="/advisor">{pending} {pending === 1 ? 'update' : 'updates'} to send</Link>
      <span>{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
    </p>
  );
}

function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="advisor-heading advisor-page-heading">
      <div className="page-head">
        <h1 className="oh-h1">{title}</h1>
        <p className="oh-small">{subtitle}</p>
      </div>
      <DeskMeta />
    </div>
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

/** Right-hand “Customer and visit context” card, with the chat entry point (frames 16, 17, 16b). */
function VisitContext({ visit, progress, showChat }: { visit: AdvisorVisit; progress: VisitProgress; showChat: boolean }) {
  const { state } = useVisit();
  const count = visit.findings.length;
  return (
    <section className="oh-panel stack" aria-label="Customer and visit context">
      <h2 className="oh-h3">Customer and visit context</h2>
      <div className="advisor-context">
        <span className="advisor-avatar" aria-hidden="true">{initials(visit.customer)}</span>
        <div className="advisor-context__who">
          <span className="oh-h3">{visit.customer}</span>
          <span className="oh-small">{visit.vehicle}</span>
          <span className="oh-small">{visit.bay} · Preferred {visit.channel}</span>
        </div>
        {showChat && <ChatButton visit={visit} unread={unreadCount(state.chats[visit.id])} />}
      </div>
      <p className="oh-small advisor-context__visit">
        <span className="advisor-context__ro">Visit {visit.id}</span>
        <StatusChip tone={progress.status === 'repair' || progress.status === 'pickup' ? 'ok' : 'info'} label={STATUS_LABELS[progress.status]} />
        <span>{count} {count === 1 ? 'finding' : 'findings'}</span>
      </p>
    </section>
  );
}

/** Left-hand visit summary card (frames 16 and 16b). */
function VisitSummaryCard({ visit, progress }: { visit: AdvisorVisit; progress: VisitProgress }) {
  return (
    <section className="oh-panel stack advisor-visit-summary" aria-label="Visit summary">
      <h2 className="oh-h3">{visit.customer} · {visit.vehicle}</h2>
      <p className="oh-small">Visit {visit.id} · {visit.bay} · {STATUS_LABELS[progress.status]}</p>
      <p className="oh-small advisor-channel">Preferred channel · {visit.channel}</p>
    </section>
  );
}

function InspectionSummary({ visit, progress, record, compact }: { visit: AdvisorVisit; progress: VisitProgress; record: DecisionRecord | null; compact?: boolean }) {
  const total = visit.findings.reduce((amount, finding) => amount + finding.cost, 0);
  return (
    <section className="oh-panel stack" aria-label="Inspection summary">
      <h2 className="oh-h3">Inspection summary</h2>
      <AdvisorFindings findings={visit.findings} status={progress.status} showNotes={!compact} decisions={decisionsByTitle(record)} />
      <div className="oh-total">
        <span className="oh-h3">{compact ? 'Total' : 'Estimate total'}</span>
        <span className="oh-price">{formatMoney(total)}</span>
      </div>
    </section>
  );
}

function linkUrl(visitId: string, kind: 'inspection' | 'estimate') {
  return 'openhood.app/visit/' + visitId.replace(/^RO-/, '') + '/' + kind;
}

/** The customer's inspection and estimate links, as they appear in the sent message. */
function MessageLinks({ visit }: { visit: AdvisorVisit }) {
  const links = inspectionUpdateLinks(visit.id);
  return (
    <dl className="advisor-message-links">
      <dt>Inspection link</dt>
      <dd><Link className="oh-plain-link" to={links.inspection} aria-label={'Open ' + visit.customer.split(' ')[0] + '’s inspection'}>{linkUrl(visit.id, 'inspection')}</Link></dd>
      <dt>Estimate link</dt>
      <dd><Link className="oh-plain-link" to={links.estimate} aria-label={'Open ' + visit.customer.split(' ')[0] + '’s estimate'}>{linkUrl(visit.id, 'estimate')}</Link></dd>
    </dl>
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
  const who = mine ? VISIT.advisor + ' · Service advisor' : visit.customer + ' · Customer';
  return (
    <div className={'oh-bubble ' + (mine ? 'oh-bubble--me' : 'oh-bubble--them')}>
      <span className="oh-bubble__who">{who} · <Timestamp at={message.at} /></span>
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
      {(message.link === 'inspection' || message.link === 'update') && <Link className="advisor-chat-link" to={links.inspection}>Open inspection</Link>}
      {(message.link === 'estimate' || message.link === 'update') && <Link className="advisor-chat-link" to={links.estimate}>Open estimate</Link>}
      {mine && <span className="advisor-chat-sent"><Icon name="check" size={14} /> Sent by {visit.channel === 'SMS' ? 'SMS' : 'email'}</span>}
    </div>
  );
}

function VisitChat({ visit, progress }: { visit: AdvisorVisit; progress: VisitProgress }) {
  const { state, dispatch } = useVisit();
  const showToast = useToast();
  const messages = state.chats[visit.id] ?? [];
  const last = messages[messages.length - 1];
  // Start from the customer's suggested reply when their message is the latest one (frame 16b).
  const [draft, setDraft] = useState(last?.from === 'customer' ? last.suggestedReply ?? '' : '');
  const [micNote, setMicNote] = useState<string | null>(null);
  const voice = useVoiceRecorder(
    ({ audioUrl, durationSec }) => {
      sendVoice({ audioUrl, durationSec, text: draft.trim() });
      setDraft('');
    },
    () => setMicNote('That recording couldn’t be saved. Please try again.'),
  );
  const unread = unreadCount(messages);
  const first = visit.customer.split(' ')[0];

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
      <PageHeading title="Chat with customer" subtitle={visit.customer + ' · Visit ' + visit.id + ' · Simulated conversation'} />
      <div className="advisor-detail-grid">
        <div className="stack">
          <VisitSummaryCard visit={visit} progress={progress} />
          <InspectionSummary visit={visit} progress={progress} record={visitDecisionRecord(state.workflow, visit.id)} compact />
          <Button variant="secondary" block to={'/advisor/' + visit.id}>Back to customer update</Button>
        </div>
        <div className="stack">
          <VisitContext visit={visit} progress={progress} showChat={false} />
          <section className="oh-panel stack advisor-chat" aria-label={'Conversation with ' + visit.customer}>
            <h2 className="oh-h3">Conversation with {first}</h2>
            <div className="chat-log" role="log" aria-live="polite">
              {messages.length === 0 ? (
                <p className="oh-small">
                  {progress.status === 'needs-update'
                    ? `No messages yet. ${first}’s update hasn’t been sent; you can send it from the customer update, or write below.`
                    : 'No messages yet. Start the conversation below.'}
                </p>
              ) : (
                <>
                  <p className="advisor-chat-day oh-caption">Today · Visit {visit.id}</p>
                  {messages.map((message) => <ChatBubble key={message.id} message={message} visit={visit} />)}
                </>
              )}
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
      </div>
    </>
  );
}

function VisitDetails({ visit, progress }: { visit: AdvisorVisit; progress: VisitProgress }) {
  const { state, dispatch } = useVisit();
  const record = visitDecisionRecord(state.workflow, visit.id);
  const first = visit.customer.split(' ')[0];
  const maySend = progress.status === 'needs-update';
  const sent = !maySend && progress.update;
  const message = updateMessageText(visit);

  function sendUpdate() {
    dispatch({ type: 'send-inspection-update', id: visit.id, at: Date.now() });
  }

  const title = maySend ? 'Send customer update' : sent ? 'Customer update sent' : 'Visit details';
  const subtitle = maySend
    ? `Draft the message ${first} will see before sending.`
    : sent ? 'Delivery and approval are separate statuses.' : visit.customer + ' · ' + visit.vehicle;

  return (
    <>
      <AdvisorBreadcrumbs current={visit.id} />
      <PageHeading title={title} subtitle={subtitle} />
      <div className="advisor-detail-grid">
        <div className="stack">
          {maySend && (
            <>
              <VisitSummaryCard visit={visit} progress={progress} />
              <section className="oh-panel stack" aria-label="Customer message preview">
                <h2 className="oh-h3">Inspection ready</h2>
                <p className="oh-small">{visit.findings.length} {visit.findings.length === 1 ? 'finding' : 'findings'} attached</p>
                <ol className="advisor-attached oh-small">
                  {visit.findings.map((finding) => (
                    <li key={finding.title}>{finding.title} — {STATUS_LABEL[finding.status].toLowerCase()}</li>
                  ))}
                </ol>
                <p className="oh-small advisor-quote">“{message}”</p>
                <p className="oh-caption">Includes inspection link and estimate · Simulated {visit.channel}</p>
                <Button block onClick={sendUpdate}>Send update to {first}</Button>
                <Link className="oh-plain-link advisor-preview-link" to={inspectionUpdateLinks(visit.id).inspection}>Preview customer inspection</Link>
              </section>
            </>
          )}
          {progress.update && (
            <>
              <section className="oh-panel stack advisor-delivered" aria-label="Delivery">
                <h2 className="oh-h3 advisor-delivered__title"><Icon name="check" size={18} /> {progress.update.channel} update delivered</h2>
                <p className="oh-small">{visit.customer} · Visit {visit.id} · Sent at <Timestamp at={progress.update.sentAt} /></p>
                <p className="oh-small advisor-delivered__status">Approval status · {STATUS_LABELS[progress.status]}</p>
                <p className="oh-caption">Demo confirmation · No message leaves this device</p>
              </section>
              <section className="oh-panel stack" aria-label="Message summary">
                <h2 className="oh-h3">Message summary</h2>
                <p className="oh-small">{message}</p>
                <MessageLinks visit={visit} />
              </section>
              {progress.status === 'waiting' && (
                <section className="oh-panel stack" aria-label="Next action">
                  <h2 className="oh-h3">Next action</h2>
                  <p className="oh-small">Wait for {first} to review the findings and respond with approval or questions. Delivered doesn’t mean approved.</p>
                  <Button variant="secondary" block to="/advisor">Back to dashboard</Button>
                  <Button block to={'/advisor/' + visit.id + '/chat'}>Open conversation with {first}</Button>
                </section>
              )}
            </>
          )}
          {!maySend && !progress.update && <VisitSummaryCard visit={visit} progress={progress} />}
          {record && <CustomerDecisions record={record} customer={visit.customer} />}
        </div>
        <div className="stack">
          <VisitContext visit={visit} progress={progress} showChat />
          <InspectionSummary visit={visit} progress={progress} record={record} />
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
            <AdvisorNotifications
              notifications={notifications}
              onRead={() => {
                dispatch({ type: 'read-advisor-notifications' });
                setNotificationsOpen(false);
                // The panel is gone, so return keyboard focus to the bell that opened it.
                document.querySelector<HTMLButtonElement>('.advisor-bell')?.focus();
              }}
            />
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
