import { MAX_RECORDING_SEC } from '../hooks/useVoiceRecorder';
import { Icon } from './Icon';

function clock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** Replaces a chat composer while a voice message is being recorded. */
export function RecordingBar({ sec, onCancel, onSend, sendLabel }: { sec: number; onCancel: () => void; onSend: () => void; sendLabel: string }) {
  return (
    <div className="composer composer--recording" role="status">
      <span className="recording-dot" aria-hidden="true" />
      <span className="recording-label">
        Recording {clock(sec)} / {clock(MAX_RECORDING_SEC)}
      </span>
      <button type="button" className="oh-btn oh-btn--secondary oh-btn--icon" aria-label="Cancel recording" onClick={onCancel}>
        <Icon name="x" size={18} />
      </button>
      <button type="button" className="oh-btn oh-btn--primary oh-btn--icon" aria-label={sendLabel} onClick={onSend}>
        <Icon name="send" size={18} />
      </button>
    </div>
  );
}
