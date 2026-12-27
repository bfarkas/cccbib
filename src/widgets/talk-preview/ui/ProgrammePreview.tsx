import type { ProgrammeTalk } from '@/entities/live-event';
import type { ReactNode } from 'react';
import { IconClock, IconMapPin, IconUser, IconWorld } from '@tabler/icons-react';
import { formatTime, languageName } from '@/entities/live-event';
import { useTranslation } from '@/shared/i18n';
import { LiveBadge } from '@/shared/ui';

const Item = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="previewMeta__item">{icon}<span className="previewMeta__text">{children}</span></div>
);

// The head of a page for a room or a talk of the schedule, the counterpart of Preview for released talks
export function ProgrammePreview({ title, description, room, talk, live = false, picture }: { title: string; description?: string | null; room?: string; talk?: ProgrammeTalk; live?: boolean; picture?: string }) {
  const t = useTranslation();
  const languages = talk ? [talk.language, ...talk.interpretations].filter(Boolean).map((code) => t(languageName(code))) : [];
  return (
    <div className="previewContainer">
      <div className="title">
        <h1 className="preview-title">{title}</h1>
        <div className="previewMeta">
          {live && <LiveBadge />}
          {room && <Item icon={<IconMapPin className="preview-icon" stroke={1.5} />}>{room}</Item>}
          {talk && <Item icon={<IconClock className="preview-icon" stroke={1.5} />}>{formatTime(talk.start)} - {formatTime(talk.end)}</Item>}
          {languages.length > 0 && <Item icon={<IconWorld className="preview-icon" stroke={1.5} />}>{languages.join(', ')}</Item>}
          {talk && talk.persons.length > 0 && <Item icon={<IconUser className="preview-icon" stroke={1.5} />}>{talk.persons.join(', ')}</Item>}
        </div>
        <h2 className="previewDescription">{description}</h2>
      </div>
      {picture && (
        <div className="preview">
          <div className="previewOverlay" />
          <div className="previewBackdrop" aria-hidden="true"><img className="previewBackdrop__img" src={picture} alt="" /></div>
        </div>
      )}
    </div>
  );
}
