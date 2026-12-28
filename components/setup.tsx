import { Icon } from './icon';

/** Between picking a course and playing it. lib/ui/setup.ts fills it in. */
export function Setup() {
  return (
    <main id="setup" className="screen" hidden>
      <header className="bar">
        <button id="setupBack" className="icon" aria-label="Back"><Icon name="back" /></button>
        <h1 id="setupTitle" className="bb-title">Set up your round</h1>
      </header>
      <div id="setupBody" />
      <div id="setupBar"><button id="setupGo" className="bb-btn bb-btn-primary wide" /></div>
    </main>
  );
}
