// What TypeScript's own lists don't have: a few things only some browsers know, and saved data, which can hold anything until it's been checked.
interface Navigator {
  /** Opened from an iPhone's home screen. */
  standalone?: boolean;
  globalPrivacyControl?: boolean;
  userAgentData?: unknown;
  setAppBadge?(count?: number): Promise<void>;
}
interface Window {
  /** Meta's own code, in meta.html. */
  fbq?: any;
  /** Pictures drawn so far by lib/testing/soft3d.ts. */
  soft3dFrames?: number;
}
interface ObjectConstructor {
  entries(o: any): [string, any][];
  values(o: any): any[];
}
interface ParentNode {
  // Everything on these pages is ordinary HTML, so what a search finds is too.
  querySelector(selectors: string): HTMLElement | null;
  querySelectorAll(selectors: string): NodeListOf<HTMLElement>;
}
