// A frame (the blog monitor, the side tube, a press screenshot) is built from
// several images. On a slow connection they arrive one by one, so the frame
// assembles itself on screen. This holds a frame's parts back until every
// image among them has loaded, then shows them together.
//
// Markup: data-frame on the frame, data-part on the frame's own images. The
// images waited on are the parts that are images and the images inside
// parts. The whole frame is held, with everything in it: post text and
// pictures inside a container never show before the container. Pictures in
// the content are not waited on. An image marked data-preview paints a
// blurred copy of itself while it loads, so the frame shows without waiting
// for it.
//
// The root layout inlines this in <head>, so it runs while the page is parsed
// and holds a frame back before its first paint. Without JavaScript nothing is
// hidden. The fade is in styles/_frames.scss.
//
// The frame elements carry suppressHydrationWarning, because this adds
// attributes the server did not render.
export const frameRevealScript = `(() => {
  // A frame drawn hidden for longer than this fades in. One that is ready
  // sooner, such as a cached image on a reload, just appears.
  const slowMs = 150;
  // Comfortably after the fade in styles/_frames.scss has finished.
  const fadeDoneMs = 1000;
  const parts =
    "img[data-part]:not([data-preview]), [data-part] img:not([data-preview])";
  const pending = new Map();
  let frameRequest = 0;

  const ready = (frame) => {
    for (const img of frame.querySelectorAll(parts)) {
      // A frame inside this one, such as a feed picture in the tube, waits
      // for its own images.
      if (img.closest("[data-frame]") !== frame) continue;
      // A broken image is complete too, so a failed part never holds the
      // frame forever.
      if (!img.complete) return false;
    }
    return true;
  };

  const show = (frame) => {
    pending.delete(frame);
    frame.removeAttribute("data-pending");
    // The fade only belongs to the reveal.
    if (frame.hasAttribute("data-slow")) {
      setTimeout(() => frame.removeAttribute("data-slow"), fadeDoneMs);
    }
  };

  // Runs just before each paint while a frame waits. An image can be
  // complete before its load event gets a turn, so checking here shows a
  // ready frame in the same paint. Only a frame that has really been drawn
  // hidden for a while is marked to fade.
  // A slow frame leaves this check to its load events, so a lazy frame far
  // down the page does not keep it running.
  const tick = (now) => {
    frameRequest = 0;
    let watching = false;
    for (const [frame, since] of pending) {
      if (frame.hasAttribute("data-slow")) continue;
      if (ready(frame)) show(frame);
      else if (now - since > slowMs) frame.setAttribute("data-slow", "");
      else watching = true;
    }
    if (watching) frameRequest = requestAnimationFrame(tick);
  };

  const hold = (frame) => {
    if (pending.has(frame)) return;
    pending.set(frame, performance.now());
    frame.setAttribute("data-pending", "");
    if (!frameRequest) frameRequest = requestAnimationFrame(tick);
  };

  const scan = (node) => {
    const found = node.matches(parts) ? [node] : [];
    for (const img of found.concat([...node.querySelectorAll(parts)])) {
      if (img.complete) continue;
      const frame = img.closest("[data-frame]");
      if (frame) hold(frame);
    }
  };

  // A background tab gets no animation frames, so loads also settle a
  // frame. Load events do not bubble. Capture sees every image on the page.
  const onImage = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    const frame = target.closest("[data-frame]");
    if (frame && pending.has(frame) && ready(frame)) show(frame);
  };
  document.addEventListener("load", onImage, true);
  document.addEventListener("error", onImage, true);

  // Frames arrive as the parser reaches them, in streamed chunks, and on
  // client navigations.
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) scan(node);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();`;
