// How much of the screen a phone's keyboard covers, known before it opens.
// Safari reports the keyboard only once it is all the way up, and meanwhile
// slides the view to the field. If the panel already fits above where the
// keyboard will be, Safari has no reason to slide, so the panel shrinks the
// moment the field takes focus, to the height this expects.
//
// The first time on a device it guesses. Then it remembers the height Safari
// reported, for that screen size and orientation, in localStorage.

// Over iPhones, from the SE to the Pro Max, the keyboard and Safari's bar
// above it cover 42–46% of the screen standing up, and about 60% on its side.
// The guess rounds up: a guess too tall shows as the panel easing a little
// taller once the real height is in, while one too short leaves the field
// under the keyboard, and Safari slides the view after all.
const portraitShare = 0.47;
const landscapeShare = 0.65;

export const keyboardStorageKey = "chat-keyboard";

export type Screen = { width: number; height: number; landscape: boolean };

// iOS keeps screen.width and screen.height upright when the phone turns, so
// the orientation comes separately and the sides are sorted here.
export function screenKey({ width, height, landscape }: Screen) {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  return `${short}x${long}-${landscape ? "landscape" : "portrait"}`;
}

export function guessKeyboard({ width, height, landscape }: Screen) {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  return Math.round(landscape ? short * landscapeShare : long * portraitShare);
}

type Store = Pick<Storage, "getItem" | "setItem">;

function readAll(store: Store): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(keyboardStorageKey) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

// The height to expect: the one last seen on this screen, or the guess.
export function expectedKeyboard(store: Store | null, screen: Screen) {
  const seen = store ? readAll(store)[screenKey(screen)] : undefined;
  return typeof seen === "number" && seen > 0 && seen < Math.max(screen.width, screen.height)
    ? seen
    : guessKeyboard(screen);
}

// Remembers the height Safari reported. Storage can be full or turned off,
// and then the next open guesses again.
export function rememberKeyboard(store: Store | null, screen: Screen, height: number) {
  if (!store) return;
  const all = readAll(store);
  const key = screenKey(screen);
  const rounded = Math.round(height);
  if (all[key] === rounded) return;
  try {
    store.setItem(keyboardStorageKey, JSON.stringify({ ...all, [key]: rounded }));
  } catch {}
}
