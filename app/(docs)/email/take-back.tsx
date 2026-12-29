'use client';
import { useEffect, useState } from 'react';

type Step = 'look' | 'ask' | 'busy' | 'done' | 'failed' | 'none';
/** The code from the link. It comes after a #, which a browser never sends along when it opens a page. */
const code = () => location.hash.slice(1);

/** If this is the browser they asked in, the app shouldn’t say we still have it. gg.asks: docs/STORAGE.md */
function forget() {
  try {
    const asks = JSON.parse(localStorage.getItem('gg.asks') || 'null');
    if (!asks?.mail) return;
    delete asks.mail;
    delete asks.post;
    localStorage.setItem('gg.asks', JSON.stringify(asks));
  } catch { /* the app finds out by itself */ }
}

/** One button. Opening the page does nothing by itself, because mail apps open links to check them. */
export function TakeBack() {
  const [step, setStep] = useState<Step>('look');
  useEffect(() => setStep(/^[\w-]{32}$/.test(code()) ? 'ask' : 'none'), []);

  const go = async () => {
    setStep('busy');
    try {
      const r = await fetch(`/api/request/stop?t=${code()}`, { method: 'POST' });
      if (!r.ok) throw new Error();
      forget();
      setStep('done');
    } catch { setStep('failed'); }
  };

  if (step === 'done') return <p className="lead" role="status">Done. We’ve deleted it, and we won’t email you about courses. Your requests are still in.</p>;
  if (step === 'none') return <p className="lead">Open this page from the link in our email. Or take it back in the app: on Play, find a course, then scroll down to “Your requests”.</p>;
  return (
    <>
      <p className="lead">Press the button and we delete your email address. Your course requests stay in, and the app still tells you when one is ready.</p>
      <p><button type="button" className="bb-btn bb-btn-primary" onClick={go} disabled={step !== 'ask' && step !== 'failed'}>Delete my email address</button></p>
      {step === 'failed' && <p className="bad" role="alert">That didn’t go through. Check your signal and press it again.</p>}
    </>
  );
}
