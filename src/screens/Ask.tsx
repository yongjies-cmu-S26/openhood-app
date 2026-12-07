import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { ChatBubble } from '../components/ChatBubble';
import { Icon } from '../components/Icon';
import { RecordingBar } from '../components/RecordingBar';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { getFinding } from '../data/findings';
import { DEFAULT_CHAT_FINDING_ID, GENERIC_REPLY, replyFor, suggestedQuestions } from '../data/techReplies';
import type { Finding, Message } from '../data/types';
import { VISIT } from '../data/visit';
import { useVisit } from '../state/VisitContext';

const nowLabel = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export default function Ask() {
  const [params] = useSearchParams();
  const finding = getFinding(params.get('finding') ?? undefined) ?? getFinding(DEFAULT_CHAT_FINDING_ID)!;
  return <TechnicianConversation key={finding.id} finding={finding} />;
}

function TechnicianConversation({ finding }: { finding: Finding }) {
  const { state, dispatch } = useVisit();
  const messages = state.messages.filter((m) => (m.findingId ?? DEFAULT_CHAT_FINDING_ID) === finding.id);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const timers = useRef<number[]>([]);
  const voice = useVoiceRecorder(
    ({ audioUrl, durationSec }) => {
      addMessage({ from: 'customer', kind: 'voice', text: 'Voice question', durationSec, audioUrl });
      scheduleReply(null);
    },
    () => setMicNote('That recording couldn’t be saved. Please try again.'),
  );

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function addMessage(message: Omit<Message, 'id' | 'at' | 'findingId'>) {
    dispatch({ type: 'addMessage', message: { ...message, id: newId(), at: nowLabel(), findingId: finding.id } });
  }

  function scheduleReply(question: string | null) {
    const reply = question === null ? GENERIC_REPLY : replyFor(finding.id, question);
    setTyping(true);
    timers.current.push(
      window.setTimeout(() => {
        addMessage({
          from: 'technician',
          kind: reply.durationSec > 0 ? 'voice' : 'text',
          text: reply.text,
          durationSec: reply.durationSec > 0 ? reply.durationSec : undefined,
        });
        setTyping(false);
      }, 1200),
    );
  }

  function ask(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setDraftError(null);
    addMessage({ from: 'customer', kind: 'text', text: clean });
    scheduleReply(clean);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) {
      setDraftError('Type a question or record a voice note before sending.');
      inputRef.current?.focus();
      return;
    }
    ask(draft);
    setDraft('');
  }

  function sendSampleVoice() {
    addMessage({ from: 'customer', kind: 'voice', text: 'Sample voice note', durationSec: 6 });
    scheduleReply(null);
  }

  async function startRecording() {
    setDraftError(null);
    setMicNote(null);
    const result = await voice.start();
    if (result === 'unsupported') {
      setMicNote('Recording isn’t available in this browser, so a sample voice note was sent.');
      sendSampleVoice();
    } else if (result === 'blocked') {
      setMicNote('Microphone access was blocked. Allow the microphone for this site to record, or type your question.');
    }
  }

  return (
    <>
      <BackLink to="/" label="Main page" />
      <div className="page-head">
        <h1 className="oh-h1">Ask your technician</h1>
        <p className="oh-small">{finding.title} · Simulated conversation</p>
      </div>
      <section className="oh-panel stack" style={{ background: 'var(--oh-blue-tint)', borderColor: 'transparent' }}>
        <h2 className="oh-h3">{finding.title}</h2>
        <span className="oh-label">
          {VISIT.technician.name} · {VISIT.technician.role}
        </span>
        <p className="oh-small">Replies may arrive later while the technician works on your car.</p>
      </section>
      <div className="chat-log" role="log" aria-live="polite" aria-label="Conversation">
        {messages.map((m) => (
          <ChatBubble key={m.id} message={m} />
        ))}
        {typing && <span className="typing">{VISIT.technician.name} is typing</span>}
      </div>
      <div className="oh-cluster">
        {suggestedQuestions(finding.id).map((q) => (
          <button key={q} type="button" className="oh-chip" onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      {voice.recordingSec !== null ? (
        <RecordingBar sec={voice.recordingSec} onCancel={() => voice.stop(false)} onSend={() => voice.stop(true)} sendLabel="Send voice question" />
      ) : (
        <form className="composer" onSubmit={onSubmit} noValidate>
          <input
            ref={inputRef}
            aria-label="Your question"
            aria-invalid={draftError ? 'true' : undefined}
            aria-describedby={draftError ? errorId : undefined}
            placeholder="Type your question…"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (draftError) setDraftError(null);
            }}
          />
          <button type="button" className="oh-btn oh-btn--secondary oh-btn--icon" aria-label="Record a voice question" onClick={startRecording}>
            <Icon name="mic" size={18} />
          </button>
          <button type="submit" className="oh-btn oh-btn--primary oh-btn--icon" aria-label="Send question">
            <Icon name="send" size={18} />
          </button>
        </form>
      )}
      {draftError && (
        <p id={errorId} className="oh-field__error" role="alert">
          <Icon name="alert" size={16} />
          {draftError}
        </p>
      )}
      {micNote && <p className="oh-small" role="alert">{micNote}</p>}
    </>
  );
}
