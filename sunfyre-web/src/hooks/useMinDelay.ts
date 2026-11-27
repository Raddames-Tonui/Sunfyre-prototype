import { useEffect, useState } from "react";

/**
 * Keeps `isActive` true for at least `ms` once it first becomes true, so
 * a skeleton never flashes for a single frame when a response is fast.
 * A skeleton that appears and disappears in 80ms reads as a visual bug,
 * not as "fast loading" — this smooths that out.
 */
export function useMinDelay(isActive: boolean, ms = 400): boolean {
  const [show, setShow] = useState(isActive);

  useEffect(() => {
    if (isActive) {
      setShow(true);
      return;
    }
    const timeout = setTimeout(() => setShow(false), ms);
    return () => clearTimeout(timeout);
  }, [isActive, ms]);

  return show;
}
