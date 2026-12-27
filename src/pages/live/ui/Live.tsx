import type { LiveRoom, ProgrammeTalk } from '@/entities/live-event';
import type { PlaybackPageProps } from '@/shared/ui';
import type { CarouselApi, TileDetails } from '@/widgets/event-carousel';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { currentTalk, formatTime, phaseOf, useLiveEvent, useNow } from '@/entities/live-event';
import type { Talk } from '@/entities/talk';
import { useTranslation } from '@/shared/i18n';
import { useMediaQuery, useWindowEvent } from '@/shared/lib';
import { LoadingScreen } from '@/shared/ui';
import { EventCarousel, roomTiles } from '@/widgets/event-carousel';
import { EventPlayer, useEventPlayback } from '@/widgets/player';
import { ProgrammePreview } from '@/widgets/talk-preview';

interface Row { title: string; events: { lectures: { nodes: Talk[] } }; details: Map<string, TileDetails>; rooms?: LiveRoom[]; talks?: ProgrammeTalk[] }

export default function LiveView({ onClose, onFocusSidebar, sidebarFocused, setIsPlayerFullscreen }: PlaybackPageProps) {
  const t = useTranslation();
  const compact = useMediaQuery('(max-width: 900px)');
  const { event, loaded } = useLiveEvent();
  const now = useNow();
  const { playback, notice, open, close, watch } = useEventPlayback(event, setIsPlayerFullscreen);
  const [activeRow, setActiveRow] = useState(0);
  const [activeTiles, setActiveTiles] = useState<Record<string, number>>({});
  const eventApis = useRef<CarouselApi[]>([]);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const rows = useMemo<Row[]>(() => {
    if (!event) return [];
    const groups = event.streaming ? [...new Set(event.rooms.map(({ group }) => group))] : [];
    const list: Row[] = groups.map((group) => ({ title: group, ...roomTiles(event, event.rooms.filter((room) => room.group === group), now, t) }));
    const finished = event.talks.filter((talk) => event.relive[talk.guid]?.thumb && !event.released.includes(talk.guid) && phaseOf(talk, now) === 'past').reverse();
    if (finished.length > 0) {
      const roomName = (id: string) => event.rooms.find((room) => room.id === id)?.name;
      list.push({
        title: t('Just finished'), talks: finished,
        details: new Map(finished.map((talk) => [talk.guid, { meta: [roomName(talk.room), formatTime(talk.start), ...talk.persons].filter(Boolean).join(' \u2022 ') }])),
        events: { lectures: { nodes: finished.map((talk) => ({ guid: talk.guid, title: talk.title, description: talk.description, duration: 0, persons: talk.persons, images: { thumbUrl: event.relive[talk.guid].thumb }, videos: [] })) } },
      });
    }
    return list;
  }, [event, now, t]);

  const rowIndex = Math.min(activeRow, Math.max(0, rows.length - 1));
  const row = rows[rowIndex];
  const tiles = row ? row.events.lectures.nodes : [];
  const tileIndex = row ? Math.min(activeTiles[row.title] || 0, tiles.length - 1) : 0;
  const tile = tiles[tileIndex];
  const room = row?.rooms?.[tileIndex];
  const talk = event && room ? currentTalk(event, room.id, now) : row?.talks?.[tileIndex];

  const select = (nextRow: number, index: number) => {
    setActiveRow(nextRow);
    setActiveTiles((current) => ({ ...current, [rows[nextRow].title]: index }));
  };
  const openTile = (nextRow: number, index: number) => {
    const { rooms, talks } = rows[nextRow];
    select(nextRow, index);
    if (rooms) open({ kind: 'live', room: rooms[index] });
    else watch(talks![index], 'relive');
  };

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const element = scroller?.firstElementChild?.children[rowIndex];
    if (scroller && element) scroller.scrollTop += element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  }, [rowIndex, Boolean(row)]);

  useWindowEvent('keydown', (e) => {
    if (sidebarFocused || playback) return;
    if (e.key === 'Escape' || e.keyCode === 461) { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowLeft' && tileIndex === 0) { e.preventDefault(); onFocusSidebar(); }
    else if (!row) return;
    else if (e.key === 'ArrowLeft') select(rowIndex, tileIndex - 1);
    else if (e.key === 'ArrowRight') select(rowIndex, Math.min(tiles.length - 1, tileIndex + 1));
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveRow(Math.max(0, rowIndex - 1)); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActiveRow(Math.min(rows.length - 1, rowIndex + 1)); }
    else if (e.key === 'Enter') openTile(rowIndex, tileIndex);
  });

  if (!row && !loaded) return <LoadingScreen />;
  return (
    <>
      {playback && <EventPlayer event={event} playback={playback} onChange={open} onClose={close} />}
      <div className={`fluidContainer liveView${playback ? ' pageUnderPlayer' : ''}`}>
        {!row && <div className="center emptyState"><p className="mutedText">{t('No event is streaming right now')}</p></div>}
        {row && (
          <>
            {!compact && <ProgrammePreview title={tile.title} description={tile.description} talk={talk} live={Boolean(room && talk)} picture={tile.images.posterUrl || tile.images.thumbUrl}
              room={room ? talk && room.name : event!.rooms.find(({ id }) => id === talk?.room)?.name} />}
            <div className="container">
              <div className="embla_vertical">
                <div className="embla__viewport homeRows" ref={scrollerRef} data-wheel="scroll" data-wheel-main>
                  <div className="embla__container embla__container_vertical">
                    {rows.map((item, index) => (
                      <div className="embla__slide" key={item.title}>
                        <EventCarousel eventApis={eventApis} events={item.events} details={item.details} activeEvent={index === rowIndex ? tileIndex : activeTiles[item.title] || 0} rowIndex={index}
                          active={index === rowIndex} conferenceTitle={item.title} showDescription={compact} onHover={select} onOpen={openTile} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      {notice && <div className="remote-notice">{notice}</div>}
    </>
  );
}
