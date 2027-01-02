'use client';
import { useEffect, useState } from 'react';

type Count = typeof import('../../../lib/ui/count.ts');
type Choice = { analytics: boolean; ads: boolean };

function says({ analytics, ads }: Choice) {
  if (analytics && ads) return 'Analytics and advertising are on in this browser.';
  if (analytics) return 'Analytics is on in this browser, and advertising is off.';
  if (ads) return 'Advertising is on in this browser, and analytics is off.';
  return 'Only the necessary kind is on in this browser.';
}

/** The switches on the privacy page. They change the same choice as the cookie settings in the app. */
export function PrivacyChoices() {
  const [count, setCount] = useState<Count | null>(null);
  const [choice, setChoice] = useState<Choice>({ analytics: false, ads: false });
  const [kept, setKept] = useState(true);

  useEffect(() => {
    let look = () => {};
    let gone = false;
    import('../../../lib/ui/count.ts').then((c) => { // it reads the address and the browser’s storage as it loads, so only here
      if (gone) return;
      look = () => setChoice({ analytics: c.left('analytics'), ads: c.left('ads') });
      look();
      setCount(c);
    });
    const again = () => look(); // they picked in the app, or in another tab
    addEventListener('pageshow', again);
    addEventListener('storage', again);
    addEventListener('bb:choice', again); // or in the banner on this page
    return () => { gone = true; removeEventListener('pageshow', again); removeEventListener('storage', again); removeEventListener('bb:choice', again); };
  }, []);

  const pick = (next: Choice) => {
    if (!count) return;
    setKept(count.choose(next));
    setChoice({ analytics: count.left('analytics'), ads: count.left('ads') });
  };
  const blocked = !!count?.signal();
  const note = !count ? 'Turn on JavaScript to change this here.'
    : !kept ? 'This browser won’t let us save your choice. Turning on Do Not Track works too.'
    : blocked ? 'Your browser asks sites not to track you, so this one doesn’t. Analytics and advertising are off.'
    : says(choice);

  return (
    <>
      <p id="choiceNote" role="status">{note}</p>
      <div id="choiceSwitches" className="switches" hidden={!count || blocked}>
        <label>
          <input type="checkbox" defaultChecked disabled />
          <span><b>Necessary</b><small>Keeps you logged in and remembers what you pick here. Always on.</small></span>
        </label>
        <label>
          <input type="checkbox" id="choiceAnalytics" checked={choice.analytics} onChange={(e) => pick({ ...choice, analytics: e.target.checked })} />
          <span><b>Analytics</b><small>PostHog and our own count, to show us how the app gets used, and recordings of how you use it, with your golf and your name hidden.</small></span>
        </label>
        <label>
          <input type="checkbox" id="choiceAds" checked={choice.ads} onChange={(e) => pick({ ...choice, ads: e.target.checked })} />
          <span><b>Advertising</b><small>Meta, to show us if our ads work.</small></span>
        </label>
      </div>
    </>
  );
}
