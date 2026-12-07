"use client";

import { useEffect, useRef, useState } from "react";

// Janice's reply is typed out on screen at about reading speed, however fast
// it streams in, so her mouth moves while her words appear. She pauses with
// her mouth closed at the end of each sentence. A long reply, or one that
// has fallen behind the stream, is typed faster, so nobody waits long.

// Characters a second: about as fast as a visitor reads.
const typeRate = 70;
// Whatever is left to type is typed within this long.
const catchUpSeconds = 4;
const sentencePauseMs = 250;

// Types up to `chars` more characters of `text` after the first `count`. It
// stops early at the end of a sentence, when there is more text after it.
export function typeStep(text: string, count: number, chars: number) {
  let next = count;
  while (chars > 0 && next < text.length) {
    next += 1;
    chars -= 1;
    if (/[.!?]/.test(text[next - 1]) && /\s/.test(text[next] ?? "")) {
      return { count: next, pause: true };
    }
  }
  return { count: next, pause: false };
}

// The pace for what is left: the reading rate, or faster to finish in time.
export function typeRateFor(backlog: number) {
  return Math.max(typeRate, backlog / catchUpSeconds);
}

type Progress = { id: number; count: number; paused: boolean };

// How much of the reply with this id shows, and whether Janice is talking.
// Under reduced motion the reply shows as it arrives, and she stays still.
export function useTyping(id: number, text: string, reduced: boolean) {
  const [progress, setProgress] = useState<Progress>({ id: 0, count: 0, paused: false });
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
    let pauseUntil = 0;
    const start = latest.current.progress;
    let typed = start.id === id ? start.count : 0;

    const tick = (now: number) => {
      const text = latest.current.text;
      const seconds = (now - last) / 1000;
      last = now;
      if (pauseUntil && now >= pauseUntil) {
        pauseUntil = 0;
        setProgress({ id, count: typed, paused: false });
      }
      if (!pauseUntil) {
        carry += typeRateFor(text.length - typed) * seconds;
        const chars = Math.floor(carry);
        carry -= chars;
        if (chars > 0) {
          const step = typeStep(text, typed, chars);
          typed = step.count;
          if (step.pause) {
            pauseUntil = now + sentencePauseMs;
            carry = 0;
          }
          setProgress({ id, count: typed, paused: step.pause });
        }
      }
      if (typed < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [id, typing]);

  return {
    shown: reduced ? text : text.slice(0, count),
    typing,
    talking: typing && count > 0 && !(progress.id === id && progress.paused),
  };
}
