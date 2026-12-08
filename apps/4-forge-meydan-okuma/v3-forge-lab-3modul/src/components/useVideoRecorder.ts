import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../engine/soundEngine';

export function useVideoRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(
    (canvas: HTMLCanvasElement | null, filenamePrefix: string) => {
      setError(null);
      if (!canvas) {
        setError('Kanvas bulunamadı.');
        return;
      }
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        setError('Tarayıcı canlı video kaydını desteklemiyor.');
        return;
      }

      try {
        soundEngine.ensureInit();
        const videoStream = canvas.captureStream(60);
        const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

        const audioStream = soundEngine.getAudioStream();
        if (audioStream) {
          tracks.push(...audioStream.getAudioTracks());
        }

        const combined = new MediaStream(tracks);
        const candidates = [
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
        ];
        const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const recorder = new MediaRecorder(combined, {
          mimeType: mimeType || undefined,
          videoBitsPerSecond: 6_000_000,
        });

        chunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const isMp4 = mimeType.includes('mp4');
          const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${filenamePrefix}_${Date.now()}.${isMp4 ? 'mp4' : 'webm'}`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        };

        recorder.start(250);
        recorderRef.current = recorder;
        setRecordSeconds(0);
        setIsRecording(true);

        const startedAt = Date.now();
        timerRef.current = window.setInterval(() => {
          setRecordSeconds(Math.floor((Date.now() - startedAt) / 1000));
        }, 250);
      } catch {
        setError('Video kaydı başlatılamadı.');
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  return { isRecording, recordSeconds, startRecording, stopRecording, error };
}
