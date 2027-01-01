import type { Talk } from '@/entities/talk';
import type { PlaybackPageProps } from '@/shared/ui';
import React, { useState, useEffect, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { IconChevronRight, IconHeartOff } from '@tabler/icons-react';
import { formatDate, formatTime, useLiveEvent, useNow, watchOptions } from '@/entities/live-event';
import { EventPlayer, Player, useEventPlayback } from '@/widgets/player';
import { ListView, LiveBadge } from '@/shared/ui';
import { useLanguage, useTranslation } from '@/shared/i18n';
import { formatDuration, useFocusedTalk } from '@/entities/talk';
import { followSchedule, readWatchlist, refreshWatchlist } from '@/features/watchlist';
import { useSetting } from '@/shared/config';
import { useWindowEvent } from '@/shared/lib';
import { ORDERS, scheduledAt, sortWatchlist } from '../model/order';

const REFRESH_MS = 5 * 60 * 1000;

const WatchlistView = React.memo(function WatchlistView({ onClose, onFocusSidebar, sidebarFocused, setIsPlayerFullscreen }: PlaybackPageProps) {
  const t = useTranslation();
  const language = useLanguage();
  const [saved, setSaved] = useState<Talk[]>(readWatchlist);
  const [order, setOrder] = useSetting('watchlistOrder');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<Talk | null>(null);
  const { event: liveEvent } = useLiveEvent();
  const { playback, notice, open, close, watch, openRecording } = useEventPlayback(liveEvent, setIsPlayerFullscreen);
  const watchlist = useMemo(() => sortWatchlist(saved, order), [saved, order]);
  const now = useNow();
  // What opens for a talk that was saved from the schedule and has no recording yet
  const offerFor = useCallback((guid: string, time: number) => {
    const talk = liveEvent?.talks.find((item) => item.guid === guid);
    const [option] = liveEvent && talk ? watchOptions(liveEvent, talk, time) : [];
    return talk && option ? { talk, option } : null;
  }, [liveEvent]);
  const playerIsOpen = selectedEvent !== null || playback !== null;
  useFocusedTalk(watchlist[selectedIndex], !sidebarFocused && !playerIsOpen);

  useEffect(() => {
    const loadWatchlist = () => setSaved(readWatchlist());

    window.addEventListener('storage', loadWatchlist);
    window.addEventListener('watchlistUpdate', loadWatchlist);

    return () => {
      window.removeEventListener('storage', loadWatchlist);
      window.removeEventListener('watchlistUpdate', loadWatchlist);
    };
  }, []);

  useEffect(() => { if (liveEvent) followSchedule(liveEvent.talks); }, [liveEvent]);

  // Recordings come out while the list is open or a talk plays
  useEffect(() => {
    if (playerIsOpen) return undefined;
    refreshWatchlist();
    const timer = setInterval(refreshWatchlist, REFRESH_MS);
    return () => clearInterval(timer);
  }, [playerIsOpen]);

  // The selection stays on its talk when new dates move the talk
  const shown = useRef(watchlist);
  useLayoutEffect(() => {
    if (shown.current === watchlist) return;
    const guid = shown.current[selectedIndex]?.guid;
    const index = watchlist.findIndex((item) => item.guid === guid);
    shown.current = watchlist;
    setSelectedIndex(index >= 0 ? index : Math.max(0, Math.min(selectedIndex, watchlist.length - 1)));
  }, [watchlist]);

  const changeOrder = (code: string) => {
    if (code === order) return;
    // Another order starts at its first talk
    shown.current = [];
    setSelectedIndex(0);
    setOrder(code);
  };
  useWindowEvent('keydown', (e) => {
    if (e.key !== 'ArrowRight' || e.defaultPrevented || sidebarFocused || playerIsOpen || watchlist.length === 0) return;
    e.preventDefault();
    changeOrder(ORDERS[(ORDERS.findIndex(({ code }) => code === order) + 1) % ORDERS.length].code);
  });

  const handleSelect = useCallback((item: Talk) => {
    // Saved from the schedule, before there was a recording
    if (item.videos.length === 0) {
      const offer = offerFor(item.guid, Date.now());
      if (offer) watch(offer.talk, offer.option);
      else openRecording(item.guid);
      return;
    }
    setSelectedEvent(item);
    setIsPlayerFullscreen(true);
  }, [setIsPlayerFullscreen, offerFor, watch, openRecording]);

  const renderItem = useCallback((event: Talk, _index: number, near: boolean) => {
    const start = scheduledAt(event);
    const option = event.videos.length > 0 ? 'recording' : offerFor(event.guid, now)?.option;
    const gone = !option && start > now && liveEvent && liveEvent.days.length > 0 && liveEvent.title === event.conference_title
      && !liveEvent.talks.some(({ guid }) => guid === event.guid);
    const date = order === 'release'
      ? event.releaseDate && formatDate(Date.parse(event.releaseDate), language)
      : start && `${formatDate(start, language)}, ${formatTime(start)}`;
    return (<>
      {event.images?.thumbUrl && (
        <img
          src={near ? event.images.thumbUrl : undefined}
          alt={near ? event.title : ''}
          className="watchlistView__thumbnail"
        />
      )}
      <div className="watchlistView__info">
        <div className="watchlistView__title">{event.title}</div>
        <div className="watchlistView__meta">
          {[event.persons.join(', '), event.duration > 0 && formatDuration(event.duration), event.conference_title, date, gone && t('No longer in the schedule')].filter(Boolean).join(' \u2022 ')}
        </div>
      </div>
      {option && <div className="watchlistView__recording">{option === 'live' ? <LiveBadge /> : `\u25B6 ${option === 'recording' ? t('Recording') : 'ReLive'}`}</div>}
    </>);
  }, [t, language, order, liveEvent, offerFor, now]);

  return (
    <>
      {selectedEvent && (
        <div className="player-fullscreen-container">
          <Player
            event={selectedEvent}
            conferenceTitle={selectedEvent.conference_title || ''}
            onClose={() => {
              setSelectedEvent(null);
              setIsPlayerFullscreen(false);
            }}
          />
        </div>
      )}
      {playback && <EventPlayer event={liveEvent} playback={playback} onChange={open} onClose={close} />}
      {notice && <div className="remote-notice">{notice}</div>}
      <div className={playerIsOpen ? 'pageUnderPlayer' : undefined}>
        <ListView
          title={t('Watchlist')}
          items={watchlist}
          loading={false}
          selectedIndex={selectedIndex}
          setSelectedIndex={setSelectedIndex}
          onClose={onClose}
          onSelect={handleSelect}
          onFocusSidebar={onFocusSidebar}
          sidebarFocused={sidebarFocused}
          disabled={playerIsOpen}
          emptyIcon={<IconHeartOff size={120} stroke={1.5} color="var(--text-muted)" />}
          emptyMessage={t('Your watchlist is empty')}
          renderItem={renderItem}
          className="watchlistView"
          itemClassName="watchlistView__item"
          selectedItemClassName="watchlistView__item--selected"
          headerControls={(
            <div className="watchlistSort">
              <span>{t('Sort by')}</span>
              {ORDERS.map(({ code, name }) => (
                <div key={code} role="button" aria-pressed={code === order} className={`guideTab${code === order ? ' guideTab--current' : ''}`} onClick={() => changeOrder(code)}>{t(name)}</div>
              ))}
              <IconChevronRight size="1.2em" />
            </div>
          )}
          countLabel={watchlist.length > 0 ? (watchlist.length === 1 ? t('{count} video', { count: 1 }) : t('{count} videos', { count: watchlist.length })) : null}
        />
      </div>
    </>
  );
});

export default WatchlistView;
