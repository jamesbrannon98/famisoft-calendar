export type Anchor = { getBoundingClientRect: () => DOMRect };

export function pointAnchor(x: number, y: number): Anchor {
  return { getBoundingClientRect: () => new DOMRect(x, y, 0, 0) };
}

export function elementAnchor(el: HTMLElement): Anchor {
  return { getBoundingClientRect: () => el.getBoundingClientRect() };
}

export const untitled = "(No title)";
