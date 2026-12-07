"use client";

import { useEffect, useRef, useState } from "react";

// Janice's reply is typed out on screen at about reading speed, however fast
// it streams in, so her mouth moves while her words appear. A long reply, or
// one that has fallen behind the stream, is typed faster, so nobody waits
// long.

// Characters a second: about as fast as a visitor reads.
const typeRate = 70;
// Whatever is left to type is typed within this long.
const catchUpSeconds = 4;

// The pace for what is left: the reading rate, or faster to finish in time.
export function typeRateFor(backlog: number) {
  return Math.max(typeRate, backlog / catchUpSeconds);
}

type Progress = { id: number; count: number };

// How much of the reply with this id shows, and whether Janice is talking.
// Under reduced motion the reply shows as it arrives, and she stays still.
export function useTyping(id: number, text: string, reduced: boolean) {
  const [progress, setProgress] = useState<Progress>({ id: 0, count: 0 });
  const count = progress.id === id ? progress.count : 0;
  const typing = !reduced && id > 0 && count < text.length;

  // The loop reads the latest text, and carries its place across restarts.
  const latest = useRef({ text, progress });
  useEffect(() => {
    latest.current = { text, progress };
  });

  useEffect(() => {
    if (!typing) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const start = latest.current.progress;
    let typed = start.id === id ? start.count : 0;

    const tick = (now: number) => {
      const text = latest.current.text;
      carry += (typeRateFor(text.length - typed) * (now - last)) / 1000;
      last = now;
      const chars = Math.floor(carry);
      if (chars > 0) {
        carry -= chars;
        typed = Math.min(text.length, typed + chars);
        setProgress({ id, count: typed });
      }
      if (typed < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [id, typing]);

  return {
    shown: reduced ? text : text.slice(0, count),
    typing,
    talking: typing && count > 0,
  };
}
