import { useEffect, useRef, useState } from 'react';

export const MAX_RECORDING_SEC = 60;

export interface Recording {
  /** data: URL, so the recording can be saved with the rest of the demo state */
  audioUrl: string;
  durationSec: number;
}

/** 'unsupported': this browser can't record. 'blocked': the person refused microphone access. */
export type StartResult = 'started' | 'unsupported' | 'blocked';

export function micSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder === 'function';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/**
 * Records a short voice message from the microphone.
 * `onRecorded` runs when a recording is stopped with send = true; `onSaveError` if it couldn't be read back.
 * Recording stops and sends automatically at MAX_RECORDING_SEC, and is discarded if the screen closes.
 */
export function useVoiceRecorder(onRecorded: (recording: Recording) => void, onSaveError: () => void) {
  const [recordingSec, setRecordingSec] = useState<number | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const keep = useRef(false);
  const callbacks = useRef({ onRecorded, onSaveError });
  callbacks.current = { onRecorded, onSaveError };

  useEffect(
    () => () => {
      keep.current = false;
      if (recorder.current?.state === 'recording') recorder.current.stop();
    },
    [],
  );

  useEffect(() => {
    if (recordingSec === null) return;
    const t = window.setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt.current) / 1000);
      setRecordingSec(sec);
      if (sec >= MAX_RECORDING_SEC) stop(true);
    }, 250);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingSec === null]);

  async function start(): Promise<StartResult> {
    if (!micSupported()) return 'unsupported';
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return 'blocked';
    }
    const rec = new MediaRecorder(stream);
    chunks.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.current.push(e.data);
    };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
      if (!keep.current || chunks.current.length === 0) return;
      const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
      try {
        callbacks.current.onRecorded({ audioUrl: await blobToDataUrl(blob), durationSec });
      } catch {
        callbacks.current.onSaveError();
      }
    };
    recorder.current = rec;
    startedAt.current = Date.now();
    rec.start();
    setRecordingSec(0);
    return 'started';
  }

  function stop(send: boolean) {
    keep.current = send;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setRecordingSec(null);
  }

  return { recordingSec, start, stop };
}
