"use client";

import { Component, type ReactNode } from "react";

// <SanityLive> loads its client code lazily. When that chunk fails to load,
// on a slow network or a busy server, the error reached the root and Next
// replaced the whole page with its bare error document: no title, no lang,
// no main. Live updates are optional, so a failure here renders nothing and
// the post stays on screen.
export class LiveBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
