import type { StreamProps } from '../model/types';
import { useEffect, useImperativeHandle, useRef } from 'react';

const attempt = (action: () => void) => {
  try {
    action();
  } catch (error) {
    console.error('AVPlay refused a call', error);
  }
};

function keepScreenOn(on: boolean) {
  const { appcommon } = window.webapis!;
  if (!appcommon) return;
  const { SCREEN_SAVER_OFF, SCREEN_SAVER_ON } = appcommon.AppCommonScreenSaverState;
  attempt(() => appcommon.setScreenSaver(on ? SCREEN_SAVER_OFF : SCREEN_SAVER_ON));
}

// Samsung's own player. The video element of its 2017 to 2019 TVs lists the audio tracks of a stream but keeps playing the first one
export function AvplayStream(props: StreamProps) {
  const { url, playing, audio, handle } = props;
  const latest = useRef(props);
  latest.current = props;
  const startedRef = useRef(false);
  const audioTracksRef = useRef<number[]>([]);

  const selectAudio = () => {
    const track = audioTracksRef.current[latest.current.audio];
    if (track !== undefined) attempt(() => window.webapis!.avplay!.setSelectTrack('AUDIO', track));
  };

  useEffect(() => {
    const avplay = window.webapis!.avplay!;
    let closed = false;
    let opened = false;
    const report: StreamProps['onState'] = (state) => { if (!closed) latest.current.onState(state); };

    const start = () => {
      if (closed) return;
      startedRef.current = true;
      const { startAt } = latest.current;
      if (startAt !== null) attempt(() => avplay.seekTo(startAt * 1000));
      attempt(() => avplay.play());
      attempt(() => { audioTracksRef.current = avplay.getTotalTrackInfo().filter(({ type }) => type === 'AUDIO').map(({ index }) => index); });
      latest.current.onAudioTracks(audioTracksRef.current.length);
      if (latest.current.audio > 0) selectAudio();
      if (!latest.current.playing) attempt(() => avplay.pause());
      report('playing');
    };

    const open = (address: string) => {
      if (closed) return;
      try {
        avplay.open(address);
        opened = true;
        avplay.setListener({
          onbufferingstart: () => report('loading'),
          onbufferingcomplete: () => report('playing'),
          oncurrentplaytime: (time: number) => { if (!closed) latest.current.onTime(time / 1000, avplay.getDuration() / 1000); },
          onstreamcompleted: () => report('ended'),
          onerror: () => report('failed'),
        });
        avplay.setDisplayRect(0, 0, 1920, 1080);
        avplay.prepareAsync(start, () => report('failed'));
      } catch (error) {
        console.error('Could not open the stream', error);
        report('failed');
      }
    };

    // The CDN answers with a redirect to a mirror, and the addresses inside the playlist are relative to that one
    fetch(url).then((response) => response.url || url, () => url).then(open);
    keepScreenOn(true);
    document.documentElement.setAttribute('data-avplay', '');
    return () => {
      closed = true;
      startedRef.current = false;
      if (opened) attempt(() => avplay.close());
      keepScreenOn(false);
      document.documentElement.removeAttribute('data-avplay');
    };
  }, [url]);

  useEffect(() => {
    if (startedRef.current) attempt(() => (playing ? window.webapis!.avplay!.play() : window.webapis!.avplay!.pause()));
  }, [playing]);

  useEffect(() => {
    if (startedRef.current) selectAudio();
  }, [audio]);

  const timeRef = useRef(0);
  const { onTime } = props;
  latest.current = { ...props, onTime: (seconds, duration) => { timeRef.current = seconds; onTime(seconds, duration); } };
  useImperativeHandle(handle, () => ({
    seek: (seconds) => attempt(() => window.webapis!.avplay!.seekTo(Math.max(0, timeRef.current + seconds) * 1000)),
  }), []);

  return <object type="application/avplayer" className="player-video player-video--avplay" aria-label="AVPlay" />;
}
