import type { StreamProps } from '../model/types';
import { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { releaseVideo } from '@/entities/talk';

export function HtmlStream({ url, playing, startAt, audio, handle, onState, onAudioTracks, onTime }: StreamProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const setVideo = useCallback((video: HTMLVideoElement | null) => {
    if (!video) releaseVideo(videoRef.current);
    videoRef.current = video;
  }, []);

  useEffect(() => {
    const video = videoRef.current!;
    if (playing) video.play()?.catch(() => {});
    else video.pause();
  }, [playing]);

  const selectAudio = useCallback(() => {
    const tracks = videoRef.current?.audioTracks;
    if (!tracks) return;
    for (let index = 0; index < tracks.length; index += 1) tracks[index].enabled = index === audio;
  }, [audio]);
  useEffect(selectAudio, [selectAudio]);

  useImperativeHandle(handle, () => ({
    seek: (seconds) => { videoRef.current!.currentTime = Math.max(0, videoRef.current!.currentTime + seconds); },
  }), []);

  return (
    <video
      ref={setVideo}
      className="player-video"
      src={url}
      autoPlay
      playsInline
      onLoadedMetadata={({ currentTarget: video }) => {
        if (startAt !== null) video.currentTime = (video.seekable.length > 0 ? video.seekable.start(0) : 0) + startAt;
        onAudioTracks(video.audioTracks?.length || 0);
        selectAudio();
      }}
      onWaiting={() => onState('loading')}
      onPlaying={() => onState('playing')}
      onTimeUpdate={({ currentTarget: video }) => onTime(video.currentTime, video.duration)}
      onEnded={() => onState('ended')}
      onError={() => onState('failed')}
    />
  );
}
