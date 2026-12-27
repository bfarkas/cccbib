declare const APP_VERSION: string;
declare const APP_ID: string;
declare module '*.html' { const source: string; export default source; }
declare module '*.css';

interface AVPlay {
  open: (url: string) => void;
  close: () => void;
  play: () => void;
  pause: () => void;
  prepareAsync: (onSuccess: () => void, onError: (error: unknown) => void) => void;
  seekTo: (milliseconds: number) => void;
  getDuration: () => number;
  getTotalTrackInfo: () => { index: number; type: string }[];
  setSelectTrack: (type: string, index: number) => void;
  setDisplayRect: (x: number, y: number, width: number, height: number) => void;
  setListener: (listener: Record<string, (value: never) => void>) => void;
}

interface Window {
  tizen?: {
    tvinputdevice: { registerKey: (name: string) => void };
    application: { getCurrentApplication: () => { exit: () => void } };
  };
  webapis?: { avplay?: AVPlay; appcommon?: { AppCommonScreenSaverState: Record<string, number>; setScreenSaver: (state: number) => void } };
  __cccbibReady?: () => void;
  webOSSystem?: { launchParams?: string; activate?: () => void };
  PalmSystem?: { launchParams?: string; activate?: () => void };
  PalmServiceBridge?: new () => {
    onservicecallback: (message: string) => void;
    call: (uri: string, params: string) => void;
    cancel: () => void;
  };
  VTTCue: typeof VTTCue;
}
interface HTMLVideoElement {
  mediaId?: string;
  audioTracks?: { length: number; [index: number]: { enabled: boolean } };
  webkitDecodedFrameCount?: number;
}
