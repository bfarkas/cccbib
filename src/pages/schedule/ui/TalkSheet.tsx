import type { LiveEvent, ProgrammeTalk, WatchOption } from '@/entities/live-event';
import { useState } from 'react';
import { formatTime, languageName, phaseOf, watchOptions } from '@/entities/live-event';
import { useTranslation } from '@/shared/i18n';
import { useWindowEvent } from '@/shared/lib';
import { useProgrammeWatchlist } from '@/widgets/player';

interface TalkSheetProps { event: LiveEvent; talk: ProgrammeTalk; now: number; active: boolean; onWatch: (talk: ProgrammeTalk, option: WatchOption) => void; onClose: () => void }

export function TalkSheet({ event, talk, now, active, onWatch, onClose }: TalkSheetProps) {
  const t = useTranslation();
  const [selected, setSelected] = useState(0);
  const { saved, toggle } = useProgrammeWatchlist(event, talk);
  const labels: Record<WatchOption, string> = { live: t('Watch live'), restart: t('Watch from the start'), relive: t('Watch ReLive'), recording: t('Watch recording') };
  const options = watchOptions(event, talk, now);
  const actions = [
    ...options.map((option) => ({ label: labels[option], run: () => onWatch(talk, option) })),
    { label: saved ? t('Remove from Watchlist') : t('Add to Watchlist'), run: toggle },
  ];
  const index = Math.min(selected, actions.length - 1);
  const languages = [talk.language, ...talk.interpretations].filter(Boolean).map((code) => t(languageName(code)));

  useWindowEvent('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Escape' || e.keyCode === 461 || e.key === 'ArrowLeft') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowUp') setSelected(Math.max(0, index - 1));
    else if (e.key === 'ArrowDown') setSelected(Math.min(actions.length - 1, index + 1));
    else if (e.key === 'Enter') { e.preventDefault(); actions[index].run(); }
  });

  return (
    <>
      <div className="talkSheet__shade" onClick={onClose} />
      <div className="talkSheet" role="dialog" aria-modal="true" aria-label={talk.title}>
        <h2>{talk.title}</h2>
        <div className="talkSheet__meta">
          {talk.track && <div><i className="guideTrack" style={{ background: talk.color }} />{talk.track}</div>}
          <div>{[event.rooms.find(({ id }) => id === talk.room)?.name, t('Day {day}', { day: talk.day + 1 }), `${formatTime(talk.start)} - ${formatTime(talk.end)}`].filter(Boolean).join(' \u2022 ')}</div>
          <div>{talk.persons.join(', ')}</div>
          <div>{languages.join(', ')}</div>
          {phaseOf(talk, now) === 'past' && options.length === 0 && <div>{t('The recording is not out yet')}</div>}
        </div>
        {actions.map(({ label, run }, position) => (
          <div key={label} role="button" className={`picker__item${position === index ? ' picker__item--selected' : ''}`} onMouseMove={() => setSelected(position)} onClick={run}>{label}</div>
        ))}
        <div className="talkSheet__text">{talk.description}</div>
      </div>
    </>
  );
}
