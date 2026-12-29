import type { LiveEvent, ProgrammeTalk } from '@/entities/live-event';
import type { PlaybackPageProps } from '@/shared/ui';
import type { Guide } from '../model/guide';
import { useState } from 'react';
import { formatDay, formatTime, phaseOf, useLiveEvent, useNow } from '@/entities/live-event';
import { readWatchlist } from '@/features/watchlist';
import { useLanguage, useTranslation } from '@/shared/i18n';
import { useWindowEvent } from '@/shared/lib';
import { LoadingScreen } from '@/shared/ui';
import { EventPlayer, useEventPlayback } from '@/widgets/player';
import { ProgrammePreview } from '@/widgets/talk-preview';
import { HALF_HOUR, LANE_WIDTH, MINUTE, PIXELS_PER_MINUTE, focusTalk, guideRooms, isVisible, laneOf, moveRoom, openDay, openToday } from '../model/guide';
import { TalkSheet } from './TalkSheet';

const ROW_HEIGHT = 83;
const VISIBLE_ROWS = 8;
const offset = (time: number, from: number) => (time - from) / MINUTE * PIXELS_PER_MINUTE;

// shortcut: laid out for the 1920 pixels of a TV, a phone needs a list instead of the time grid
export default function ScheduleView({ onClose, onFocusSidebar, sidebarFocused, setIsPlayerFullscreen }: PlaybackPageProps) {
  const t = useTranslation();
  const { event, loaded } = useLiveEvent();
  const now = useNow();
  const { playback, notice, open, close, watch } = useEventPlayback(event, setIsPlayerFullscreen);
  const [moved, setMoved] = useState<Guide | null>(null);
  const [sheetFor, setSheetFor] = useState('');
  // A new version of the schedule can drop the highlighted talk
  const known = event && moved && event.talks.some(({ guid, day }) => guid === moved.guid && day === moved.day);
  const opened = known ? moved : event && openToday(event, now);
  const talk = opened && event!.talks.find(({ guid }) => guid === opened.guid);
  // or move it out of view
  const guide = talk && !isVisible(talk, opened.from) ? focusTalk(opened, talk, now) : opened;
  const sheetOpen = Boolean(known && sheetFor === talk?.guid);

  const select = (next: ProgrammeTalk) => { if (guide) setMoved(focusTalk(guide, next, now)); };

  useWindowEvent('keydown', (e) => {
    if (sidebarFocused || playback || sheetOpen) return;
    if (e.key === 'Escape' || e.keyCode === 461) { e.preventDefault(); onClose(); return; }
    if (!event || !guide || !talk) {
      if (e.key === 'ArrowLeft') onFocusSidebar();
      return;
    }
    if (!/^(Arrow(Left|Right|Up|Down)|Enter)$/.test(e.key)) return;
    e.preventDefault();
    if (guide.tabs) {
      const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      const days = [...new Set(event.talks.map(({ day }) => day))].sort((a, b) => a - b);
      const day = days[days.indexOf(guide.day) + step];
      if (step === -1 && day === undefined) onFocusSidebar();
      else if (step !== 0 && day !== undefined) setMoved({ ...openDay(event, day, now, talk.room)!, tabs: true });
      else if (e.key === 'ArrowDown' || e.key === 'Enter') setMoved({ ...guide, tabs: false });
      return;
    }
    const lane = laneOf(event, talk.room, guide.day);
    const index = lane.indexOf(talk);
    if (e.key === 'ArrowLeft') { if (index > 0) select(lane[index - 1]); else onFocusSidebar(); }
    else if (e.key === 'ArrowRight') { if (lane[index + 1]) select(lane[index + 1]); }
    else if (e.key === 'Enter') { setMoved(guide); setSheetFor(talk.guid); }
    else setMoved(moveRoom(event, guide, talk, e.key === 'ArrowUp' ? -1 : 1, now));
  });

  if (!guide || !talk || !event) {
    return loaded ? <div className="center emptyState"><p className="mutedText">{t('There is no schedule right now')}</p></div> : <LoadingScreen />;
  }
  return (
    <>
      {playback && <EventPlayer event={event} playback={playback} onChange={open} onClose={close} />}
      <div className={`scheduleView${playback ? ' pageUnderPlayer' : ''}`}>
        <ProgrammePreview title={talk.title} description={talk.description} talk={talk} live={phaseOf(talk, now) === 'now'} room={event.rooms.find(({ id }) => id === talk.room)?.name} />
        <DayTabs event={event} guide={guide} focused={guide.tabs && !sidebarFocused} onOpen={(day) => setMoved(openDay(event, day, now, talk.room))} />
        <Grid event={event} guide={guide} talk={talk} now={now} focused={!guide.tabs && !sidebarFocused} onOpen={(next) => { select(next); setSheetFor(next.guid); }} />
        {sheetOpen && <TalkSheet event={event} talk={talk} now={now} active={!playback} onWatch={watch} onClose={() => setSheetFor('')} />}
      </div>
      {notice && <div className="remote-notice">{notice}</div>}
    </>
  );
}

function DayTabs({ event, guide, focused, onOpen }: { event: LiveEvent; guide: Guide; focused: boolean; onOpen: (day: number) => void }) {
  const t = useTranslation();
  const language = useLanguage();
  const first = new Map<number, number>();
  event.talks.forEach(({ day, start }) => { if (!first.has(day)) first.set(day, start); });
  return (
    <div className="guideTabs">
      {[...first].sort(([a], [b]) => a - b).map(([day, start]) => (
        <div key={day} role="button" className={`guideTab${day === guide.day ? ` guideTab--current${focused ? ' guideTab--focused' : ''}` : ''}`} onClick={() => onOpen(day)}>
          {t('Day {day}', { day: day + 1 })}, {formatDay(start, language)}
        </div>
      ))}
    </div>
  );
}

function Grid({ event, guide, talk: current, now, focused, onOpen }: { event: LiveEvent; guide: Guide; talk: ProgrammeTalk; now: number; focused: boolean; onOpen: (talk: ProgrammeTalk) => void }) {
  const t = useTranslation();
  const saved = new Set(readWatchlist().map(({ guid }) => guid));
  const { from } = guide;
  const rooms = guideRooms(event);
  const row = rooms.findIndex(({ id }) => id === current.room);
  const top = Math.max(0, Math.min(row - VISIBLE_ROWS + 2, rooms.length - VISIBLE_ROWS));
  const line = offset(now, from);
  const offer = (talk: ProgrammeTalk) => {
    const phase = phaseOf(talk, now);
    if (phase === 'now') return t('Live');
    if (phase === 'future') return saved.has(talk.guid) ? `\u2605 ${t('Watchlist')}` : '';
    if (event.released.includes(talk.guid)) return `\u25B6 ${t('Recording')}`;
    return event.relive[talk.guid] ? '\u25B6 ReLive' : '';
  };
  return (
    <div className="guide">
      <div className="guideRuler">
        {Array.from({ length: Math.ceil(LANE_WIDTH / PIXELS_PER_MINUTE * MINUTE / HALF_HOUR) }, (_, index) => from + index * HALF_HOUR).map((time) => (
          <span key={time} style={{ left: offset(time, from) }}>{formatTime(time)}</span>
        ))}
      </div>
      {rooms.slice(top, top + VISIBLE_ROWS).map((room, index) => (
        <div key={room.id} className={`guideRow${room.id === current.room ? ' guideRow--active' : ''}`} style={{ top: 44 + index * ROW_HEIGHT }}>
          <div className="guideRoom">{room.name}</div>
          <div className="guideLane">
            {laneOf(event, room.id, guide.day).filter((talk) => isVisible(talk, from)).map((talk) => {
              const left = Math.max(0, offset(talk.start, from));
              return (
                <div key={talk.guid} role="button" className={`guideTalk guideTalk--${phaseOf(talk, now)}${focused && talk === current ? ' guideTalk--focused' : ''}`}
                  style={{ left, width: offset(talk.end, from) - left - 4 }} onClick={() => onOpen(talk)}>
                  <i className="guideTalk__track" style={{ background: talk.color }} />
                  <div className="guideTalk__title">{talk.title}</div>
                  <div className="guideTalk__meta">{[offer(talk), formatTime(talk.start), ...talk.persons].filter(Boolean).join(' \u2022 ')}</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {line >= 0 && line < LANE_WIDTH && <div className="guideNow" style={{ left: 230 + line }}><span>{formatTime(now)}</span></div>}
    </div>
  );
}
