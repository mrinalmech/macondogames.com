"use client";

import { Component, type ReactNode } from "react";

// What a reader does first: point, touch, scroll, or press a key.
const firstMoves = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;

// <SanityLive> loads its client code lazily and then holds a connection open
// to Sanity. Both wait here for the reader's first move. A page load with no
// one there, such as a crawler or PageSpeed, never opens the connection,
// which had timed out in PageSpeed and logged an error. Its 20 KB of code
// also stays off the first load.
//
// When that chunk fails to load, on a slow network or a busy server, the error
// reached the root and Next replaced the whole page with its bare error
// document: no title, no lang, no main. Live updates are optional, so a
// failure here renders nothing and the post stays on screen.
export class LiveBoundary extends Component<
  { children: ReactNode },
  { ready: boolean; failed: boolean }
> {
  state = { ready: false, failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidMount() {
    for (const type of firstMoves) {
      window.addEventListener(type, this.start, { passive: true });
    }
  }

  componentWillUnmount() {
    this.stopListening();
  }

  start = () => {
    this.stopListening();
    this.setState({ ready: true });
  };

  stopListening() {
    for (const type of firstMoves) {
      window.removeEventListener(type, this.start);
    }
  }

  render() {
    return this.state.ready && !this.state.failed ? this.props.children : null;
  }
}
