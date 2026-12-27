import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';
import type { Talk } from '@/entities/talk';
import type { LiveRoom, ProgrammeTalk } from '@/entities/live-event';
import type { useControlsVisibility } from './useControlsVisibility';

export type Selector = 'language' | 'subtitle' | 'aspect' | 'speed';
export interface Focus { area: 'none' | 'buttons' | 'progress' | 'back'; id: string | null }
export interface PlayerButton {
  id: string;
  align: string;
  label: string;
  icon: ReactNode;
  activeIcon?: ReactNode;
  onPress: () => void;
  disabled?: boolean;
}
export interface PlayerProps { event: Talk; conferenceTitle?: string; onClose: () => void; onClosing?: () => void; startAt?: number }
export interface NowPlaying { event: Talk; playing: boolean; running: boolean; position: number; duration: number; rate: number }
export interface KeyboardContext {
  onClose: () => void;
  controls: ReturnType<typeof useControlsVisibility>;
  selector: Selector | null;
  selectorLength: number;
  selectorIndex: number;
  setSelectorIndex: Dispatch<SetStateAction<number>>;
  openSelector: (name: Selector) => void;
  confirmSelector: (index: number) => void;
  closeSelector: () => void;
  buttons: PlayerButton[];
  backButton: boolean;
  hasControls?: boolean;
  hasMultipleLanguages: boolean;
  hasSubtitles: boolean;
  setPlaying: Dispatch<SetStateAction<boolean>>;
  seek: (seconds: number) => void;
  toggleMute: () => void;
  onChannel?: (step: number) => void;
}

export interface StreamHandle { seek: (seconds: number) => void }
export type StreamState = 'loading' | 'playing' | 'ended' | 'failed';
export interface StreamProps {
  url: string;
  playing: boolean;
  // Seconds into the recording, or null for the present. Players open the growing playlist of a running talk at its end
  startAt: number | null;
  audio: number;
  handle: RefObject<StreamHandle | null>;
  onState: (state: StreamState) => void;
  onAudioTracks: (count: number) => void;
  onTime: (seconds: number, duration: number) => void;
}

export type Playback =
  | { kind: 'live'; room: LiveRoom }
  | { kind: 'relive'; talk: ProgrammeTalk }
  | { kind: 'recording'; talk: Talk };
