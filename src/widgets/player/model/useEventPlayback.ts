import type { LiveEvent, ProgrammeTalk, WatchOption } from '@/entities/live-event';
import type { Playback } from './types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTalkByGuid } from '@/entities/talk';
import { useTranslation } from '@/shared/i18n';

const NOTICE_MS = 3500;

export function useEventPlayback(event: LiveEvent | null, setIsPlayerFullscreen: (value: boolean) => void) {
  const t = useTranslation();
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [notice, setNotice] = useState('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const open = useCallback((next: Playback) => {
    setPlayback(next);
    setIsPlayerFullscreen(true);
  }, [setIsPlayerFullscreen]);
  const close = useCallback(() => {
    setPlayback(null);
    setIsPlayerFullscreen(false);
  }, [setIsPlayerFullscreen]);

  const openRecording = useCallback(async (guid: string) => {
    const talk = await fetchTalkByGuid(guid).catch(() => null);
    if (!mounted.current) return;
    if (talk && talk.videos.length > 0) open({ kind: 'recording', talk });
    else setNotice(t('The recording is not out yet'));
  }, [open, t]);

  const watch = useCallback((talk: ProgrammeTalk, option: WatchOption) => {
    if (option === 'recording') { openRecording(talk.guid); return; }
    const room = event?.rooms.find(({ id }) => id === talk.room);
    if (option !== 'live') open({ kind: 'relive', talk });
    else if (room) open({ kind: 'live', room });
  }, [event, open, openRecording]);

  return { playback, notice, open, close, watch, openRecording };
}
