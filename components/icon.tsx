const NAMES = {
  back: 'M15 4l-8 8 8 8',
  forward: 'M9 4l8 8-8 8',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
};

/** A line drawing on a 24 by 24 grid: one of the shared ones by name, or its own path. */
export function Icon({ name, d }: { name: keyof typeof NAMES; d?: never } | { name?: never; d: string }) {
  return (
    <svg viewBox="0 0 24 24">
      <path d={name ? NAMES[name] : d} />
    </svg>
  );
}
