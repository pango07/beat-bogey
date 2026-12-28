/** Live position from the device. Works with no network: the browser asks the GPS chip. */
export class Gps {
  declare began: any; declare fix: any; declare id: any; declare onChange: any; declare state: any; declare tick: any;
  constructor(onChange) { this.onChange = onChange; this.fix = null; this.state = 'off'; }
  start() {
    if (this.id !== undefined) return;
    if (!('geolocation' in navigator)) { this.set('none'); return; }
    this.began = Date.now(); this.set('searching');
    this.id = navigator.geolocation.watchPosition(
      (p) => { this.fix = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, at: Date.now() }; this.set('on'); },
      (e) => { if (e.code === 1) { this.stop(); this.set('denied'); } else if (!this.fix) this.set('searching'); },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 60000 });
    this.tick = setInterval(() => this.onChange(), 5000); // so a lost signal shows as lost
  }
  stop() { if (this.id !== undefined) navigator.geolocation.clearWatch(this.id); clearInterval(this.tick); this.id = undefined; this.state = 'off'; }
  set(s) { this.state = s; this.onChange(); }
  get age() { return this.fix ? (Date.now() - this.fix.at) / 1000 : Infinity; }
}
