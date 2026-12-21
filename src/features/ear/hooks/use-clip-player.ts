"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Plays one clip at a time; a new one stops the last. */
export function useClipPlayer() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  /** `rate` below 1 slows the word down; browsers keep its pitch, so it still sounds like the same voice. */
  const play = useCallback((src: string, rate = 1) => {
    audio.current?.pause();
    const clip = new Audio(src);
    clip.playbackRate = rate;
    audio.current = clip;
    setFailed(false);
    setPlaying(true);
    clip.onended = () => setPlaying(false);
    clip.play().catch(() => {
      // Cut off while it was still loading (an answer, or the next word) is not a clip that failed.
      if (audio.current !== clip) return;
      setPlaying(false);
      setFailed(true);
    });
  }, []);
  /** Fetches a clip ahead, so the next word plays the moment it is asked for. */
  const preload = useCallback((src: string) => {
    new Audio(src).preload = "auto";
  }, []);
  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => () => audio.current?.pause(), []);
  return { play, preload, stop, playing, failed };
}
