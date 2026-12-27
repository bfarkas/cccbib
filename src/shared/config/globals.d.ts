declare const APP_VERSION: string;
declare const APP_ID: string;
declare module '*.html' { const source: string; export default source; }
declare module '*.css';

interface Window {
  tizen?: {
    tvinputdevice: { registerKey: (name: string) => void };
    application: { getCurrentApplication: () => { exit: () => void } };
  };
  webapis?: { appcommon?: { AppCommonScreenSaverState: Record<string, number>; setScreenSaver: (state: number) => void } };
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
