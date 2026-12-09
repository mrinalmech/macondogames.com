import { useLayoutEffect, useState } from "react";

// Next keeps a page it leaves mounted but hidden, so a half-written form or
// its thank-you note would still be there on return. Hiding runs this
// effect's cleanup, and keying the form with the count brings it back blank
// on the next visit.
export function useVisitKey() {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((current) => current + 1), []);
  return visit;
}
