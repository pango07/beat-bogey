// The switch on the privacy page. It changes the same choice as the cookie banner.
import { optedOut, signal, choose } from './count.js';
const note = document.getElementById('choiceNote'), b = document.getElementById('choiceBtn');
function paint() {
  const no = optedOut(); b.hidden = signal() && !no;
  note.textContent = signal() ? 'Your browser asks sites not to track you, so this one doesn’t.' : no ? 'It’s set to only necessary in this browser. You’re not being counted.' : 'You’re being counted in this browser.'; b.textContent = no ? 'Count me again' : 'Only necessary';
}
b.onclick = () => { if (!choose(optedOut())) { note.textContent = 'This browser won’t let us save your choice. Turning on Do Not Track works too.'; return; } paint(); };
paint();
