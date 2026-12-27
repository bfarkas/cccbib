import type Hls from 'hls.js';
import type { StreamProps } from '../model/types';
import { useEffect, useImperativeHandle, useRef } from 'react';
import { releaseVideo } from '@/entities/talk';

const loadHls = () => import('hls.js').then((module) => module.default);
const CONFIG = { backBufferLength: 30, maxMaxBufferLength: 60 };

// The players built into a Samsung TV of 2018 and into Chrome cannot switch the audio track, and join a running talk at its end. hls.js does both
export function Stream(props: StreamProps) {
  const { url, playing, audio, handle, onState, onTime } = props;
  const latest = useRef(props);
  latest.current = props;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const selectAudio = () => {
    const hls = hlsRef.current;
    const tracks = videoRef.current!.audioTracks;
    if (hls) {
      if (hls.audioTracks[latest.current.audio] && hls.audioTrack !== latest.current.audio) hls.audioTrack = latest.current.audio;
    } else if (tracks) {
      for (let index = 0; index < tracks.length; index += 1) tracks[index].enabled = index === latest.current.audio;
    }
  };

  useEffect(() => {
    const video = videoRef.current!;
    let closed = false;
    loadHls().then((HlsPlayer) => {
      if (closed) return;
      if (!HlsPlayer.isSupported()) {
        video.src = url;
        return;
      }
      const hls = new HlsPlayer({ ...CONFIG, startPosition: latest.current.startAt ?? -1 });
      hlsRef.current = hls;
      hls.on(HlsPlayer.Events.AUDIO_TRACKS_UPDATED, (_event, { audioTracks }) => {
        latest.current.onAudioTracks(audioTracks.length);
        selectAudio();
      });
      hls.on(HlsPlayer.Events.ERROR, (_event, { fatal, details }) => {
        if (!fatal) return;
        console.error('The stream stopped', details);
        latest.current.onState('failed');
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    }).catch((error) => {
      console.error('Could not load the player', error);
      if (!closed) latest.current.onState('failed');
    });
    return () => {
      closed = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
      releaseVideo(video);
    };
  }, [url]);

  useEffect(() => {
    const video = videoRef.current!;
    if (playing) video.play()?.catch(() => {});
    else video.pause();
  }, [playing]);

  useEffect(selectAudio, [audio]);

  useImperativeHandle(handle, () => ({
    seek: (seconds) => { videoRef.current!.currentTime = Math.max(0, videoRef.current!.currentTime + seconds); },
  }), []);

  return (
    <video
      ref={videoRef}
      className="player-video"
      autoPlay={playing}
      playsInline
      onLoadedMetadata={({ currentTarget: video }) => {
        if (hlsRef.current) return;
        const { startAt, onAudioTracks } = latest.current;
        if (startAt !== null) video.currentTime = (video.seekable.length > 0 ? video.seekable.start(0) : 0) + startAt;
        onAudioTracks(video.audioTracks?.length || 0);
        selectAudio();
      }}
      onWaiting={() => onState('loading')}
      onPlaying={() => onState('playing')}
      onTimeUpdate={({ currentTarget: video }) => onTime(video.currentTime, video.duration)}
      onEnded={() => onState('ended')}
      onError={() => { if (!hlsRef.current) onState('failed'); }}
    />
  );
}
