import type { LiveEvent } from '@/entities/live-event';
import type { Playback, PlayerButton, Selector, StreamHandle, StreamState } from '../model/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconBookmark, IconBookmarkFilled, IconBroadcast, IconChevronLeft, IconChevronRight, IconPlayerPause, IconPlayerPauseFilled, IconPlayerPlay, IconPlayerPlayFilled,
  IconPlayerSkipBack, IconPlayerSkipBackFilled, IconPlayerTrackNext, IconPlayerTrackNextFilled, IconPlayerTrackPrev, IconPlayerTrackPrevFilled, IconWorld, IconWorldFilled,
} from '@tabler/icons-react';
import { currentTalk, formatTime, languageName, nextTalk, phaseOf, progressOf, useNow, watchOptions } from '@/entities/live-event';
import { useSetting } from '@/shared/config';
import { useTranslation } from '@/shared/i18n';
import { useDelayedFlag, usePageTitle } from '@/shared/lib';
import { LiveBadge, Spinner } from '@/shared/ui';
import { useProgrammeWatchlist } from '../model/useProgrammeWatchlist';
import { useControlsVisibility } from '../model/useControlsVisibility';
import { usePlayerKeyboard } from '../model/usePlayerKeyboard';
import { AvplayStream } from './AvplayStream';
import { Controls } from './Controls';
import { HtmlStream } from './HtmlStream';
import { formatClock } from './ProgressBar';
import { SelectorModal } from './SelectorModal';
import { osdIcon } from './osdIcon';

const RETRY_MS = 4000;
const SPINNER_MS = 800;
const SEEK_SECONDS = 10;

interface LivePlayerProps {
  event: LiveEvent;
  playback: Exclude<Playback, { kind: 'recording' }>;
  onChange: (playback: Playback) => void;
  onClose: () => void;
}

export function LivePlayer({ event, playback, onChange, onClose }: LivePlayerProps) {
  const t = useTranslation();
  const now = useNow();
  const [iconVariant] = useSetting('iconVariant');
  const live = playback.kind === 'live';
  const room = live ? playback.room : event.rooms.find(({ id }) => id === playback.talk.room);
  const talk = live ? currentTalk(event, playback.room.id, now) : playback.talk;
  const upcoming = live ? nextTalk(event, playback.room.id, now) : undefined;
  const relive = live ? undefined : event.relive[playback.talk.guid];
  const url = live ? playback.room.hls : relive!.url;

  const [playing, setPlaying] = useState(true);
  const [state, setState] = useState<StreamState>('loading');
  const [time, setTime] = useState({ current: relive ? relive.offset : 0, duration: 0 });
  const [audioTracks, setAudioTracks] = useState(0);
  const [audio, setAudio] = useState(0);
  const [selector, setSelector] = useState<Selector | null>(null);
  const [selectorIndex, setSelectorIndex] = useState(0);
  // A new session opens the stream again, so a live picture continues at the present
  const [session, setSession] = useState(0);
  const handle = useRef<StreamHandle | null>(null);
  const showSpinner = useDelayedFlag(state === 'loading', SPINNER_MS);
  const controls = useControlsVisibility({ selectorOpen: Boolean(selector), playing });
  usePageTitle(talk ? talk.title : room?.name);

  useEffect(() => {
    if (state !== 'failed') return undefined;
    const retry = setTimeout(() => {
      setState('loading');
      setSession((value) => value + 1);
    }, RETRY_MS);
    return () => clearTimeout(retry);
  }, [state]);

  // The TV stops the player when another app takes the screen
  useEffect(() => {
    const reopen = () => {
      if (!document.hidden) setSession((value) => value + 1);
    };
    document.addEventListener('visibilitychange', reopen);
    return () => document.removeEventListener('visibilitychange', reopen);
  }, []);

  const changePlaying: React.Dispatch<React.SetStateAction<boolean>> = (value) => {
    const next = typeof value === 'function' ? value(playing) : value;
    if (next && !playing && live) setSession((count) => count + 1);
    setPlaying(next);
  };
  const seek = (seconds: number) => { if (!live) handle.current?.seek(seconds); };
  const zap = (step: number) => {
    const index = event.rooms.findIndex(({ id }) => id === room?.id);
    onChange({ kind: 'live', room: event.rooms[(index + step + event.rooms.length) % event.rooms.length] });
  };

  // The first track is the hall itself, the others are its interpretations in the order the schedule names them
  const audioNames = useMemo(() => Array.from({ length: audioTracks }, (_, index) => {
    if (index === 0) return talk?.language ? t('Original ({language})', { language: t(languageName(talk.language)) }) : t('Original');
    const code = talk?.interpretations[index - 1];
    return code ? t(languageName(code)) : t('Interpretation {number}', { number: index });
  }), [audioTracks, talk, t]);
  const selectAudio = (index: number) => {
    setAudio(index);
    setSelector(null);
  };
  const openSelector = (name: Selector) => {
    if (name !== 'language') return;
    setSelectorIndex(audio);
    setSelector(name);
  };

  const { saved, toggle } = useProgrammeWatchlist(event, talk);
  const running = Boolean(talk && phaseOf(talk, now) === 'now');
  const buttons: PlayerButton[] = [];
  if (live && talk && watchOptions(event, talk, now).includes('restart')) {
    buttons.push({ id: 'restart', align: 'left', label: t('Watch from the start'), ...osdIcon(iconVariant, IconPlayerSkipBack, IconPlayerSkipBackFilled), onPress: () => onChange({ kind: 'relive', talk }) });
  }
  if (!live && running && event.streaming && room) {
    buttons.push({ id: 'live', align: 'left', label: t('Back to live'), ...osdIcon(iconVariant, IconBroadcast), onPress: () => onChange({ kind: 'live', room }) });
  }
  if (audioTracks > 1) buttons.push({ id: 'language', align: 'left', label: t('Select Language'), ...osdIcon(iconVariant, IconWorld, IconWorldFilled), onPress: () => openSelector('language') });
  buttons.push(live
    ? { id: 'previous', align: 'center', label: t('Previous room'), ...osdIcon(iconVariant, IconChevronLeft), onPress: () => zap(-1) }
    : { id: 'skipback', align: 'center', label: t('Skip Back'), ...osdIcon(iconVariant, IconPlayerTrackPrev, IconPlayerTrackPrevFilled), onPress: () => seek(-SEEK_SECONDS) });
  buttons.push({
    id: 'playpause', align: 'center', label: playing ? t('Pause') : t('Play'),
    ...(playing ? osdIcon(iconVariant, IconPlayerPause, IconPlayerPauseFilled) : osdIcon(iconVariant, IconPlayerPlay, IconPlayerPlayFilled)), onPress: () => changePlaying(!playing),
  });
  buttons.push(live
    ? { id: 'next', align: 'center', label: t('Next room'), ...osdIcon(iconVariant, IconChevronRight), onPress: () => zap(1) }
    : { id: 'skipforward', align: 'center', label: t('Skip Forward'), ...osdIcon(iconVariant, IconPlayerTrackNext, IconPlayerTrackNextFilled), onPress: () => seek(SEEK_SECONDS) });
  if (talk) buttons.push({ id: 'watchlist', align: 'right', label: saved ? t('In Watchlist') : t('Add to Watchlist'), icon: saved ? <IconBookmarkFilled /> : <IconBookmark />, onPress: toggle });

  usePlayerKeyboard({
    onClose, controls, selector, selectorLength: audioNames.length, selectorIndex, setSelectorIndex, openSelector, confirmSelector: selectAudio, closeSelector: () => setSelector(null),
    buttons, backButton: false, hasMultipleLanguages: audioTracks > 1, hasSubtitles: false, setPlaying: changePlaying, seek, toggleMute: () => {}, onChannel: live ? zap : undefined,
  });

  // The recording of a running talk has no length yet, so it ends now
  const duration = time.duration > 0 && Number.isFinite(time.duration) ? time.duration : relive && talk ? relive.offset + (now - talk.start) / 1000 : 0;
  const percent = live ? (talk ? progressOf(talk, now) : 0) : duration > 0 ? Math.min(100, time.current / duration * 100) : 0;
  const Stream = window.webapis?.avplay ? AvplayStream : HtmlStream;
  return (
    <div className={`player-wrapper ${controls.visible ? 'player-wrapper--controls-visible' : 'player-wrapper--controls-hidden'}`} onMouseMove={controls.show}>
      <Stream
        key={`${url}#${session}`}
        url={url}
        playing={playing}
        startAt={live ? null : time.current}
        audio={audio}
        handle={handle}
        onState={(next) => (next === 'ended' && !live ? onClose() : setState(next === 'ended' ? 'failed' : next))}
        onAudioTracks={setAudioTracks}
        onTime={(current, duration) => setTime((value) => (Math.floor(value.current) === Math.floor(current) ? value : { current, duration }))}
      />
      {showSpinner && <div className="player-buffering"><Spinner /></div>}
      {state === 'failed' && <div className="player-toast">{t('No picture right now, trying again')}</div>}
      <Controls
        title={talk ? talk.title : t('Break')}
        kicker={<div className="livePlayer__room">{live && <LiveBadge />}{room?.name}</div>}
        buttons={buttons}
        focus={controls.focus}
        video={null}
        progress={(
          <>
            <div className="playerProgress">
              <span className="playerProgress__time">{live ? talk && formatTime(talk.start) : formatClock(time.current)}</span>
              <div className="playerProgress__barWrapper"><div className="playerProgress__bar"><div className="playerProgress__fill" style={{ width: `${percent}%` }} /></div></div>
              <span className="playerProgress__time">{live ? talk && formatTime(talk.end) : formatClock(duration)}</span>
            </div>
            <div className="livePlayer__next">{upcoming && t('Next {time}: {title}', { time: formatTime(upcoming.start), title: upcoming.title })}</div>
          </>
        )}
      />
      {selector && (
        <SelectorModal
          title={t('Select Language')}
          options={audioNames.map((_, index) => String(index))}
          selectedIndex={selectorIndex}
          currentValue={String(audio)}
          getLabel={(value) => audioNames[Number(value)]}
          onSelect={(value) => selectAudio(Number(value))}
          onHover={setSelectorIndex}
          onClose={() => setSelector(null)}
        />
      )}
    </div>
  );
}
