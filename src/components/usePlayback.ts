import { useCallback, useEffect, useRef, useState } from 'react';
import { stopAllAudio } from '../services/audioService';

type Playback = (
  callbacks: { onDone: () => void; onStopped: () => void; onError: () => void },
  signal: AbortSignal,
) => Promise<void>;

export function usePlayback() {
  const [isPlaying, setIsPlaying] = useState(false);
  const playback = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    const request = playback.current;
    if (request) {
      playback.current = null;
      request.abort();
      setIsPlaying(false);
      void stopAllAudio();
    }
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback((play: Playback) => {
    if (playback.current) return;
    const request = new AbortController();
    playback.current = request;
    setIsPlaying(true);
    const finish = () => {
      if (playback.current !== request) return;
      playback.current = null;
      setIsPlaying(false);
    };

    void play({ onDone: finish, onStopped: finish, onError: finish }, request.signal).catch(finish);
  }, []);

  return { isPlaying, start, stop };
}
