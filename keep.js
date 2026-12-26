// The Home Screen, and the site saved on this device for reading with no signal (sw.js makes and keeps it).

export function initKeep(App, { S, save }) {
  const { esc } = App, can = 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext && window.top === window;
  const onHome = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  let st = can ? 'wait' : 'no', bytes = 0, ask = null;
  const again = () => { if (App.sideName === 'home') App.renderSide({ keepScroll: true }); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; again(); });
  // the version this page came with, asked for as it opens
  const mine = can && !App.solo ? fetch('files.json', { cache: 'no-cache' }).then(r => r.json()).then(j => j.v, () => '') : '';
  async function start() {
    if (!can) return;
    try {
      navigator.serviceWorker.addEventListener('message', async e => {
        if (!e.data || !('kept' in e.data)) return; const k = e.data.kept; st = k ? 'ok' : 'off'; bytes = k?.bytes || bytes; again();
        if (k?.v && k.v === await mine) e.source?.postMessage({ use: k.v });          // the page may lean on the copy at once, if it is the very same version
      });
      await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready; st = 'busy'; again(); reg.active.postMessage('keep');
      if (onHome()) navigator.storage?.persist?.().catch(() => {});       // an app on the Home Screen may ask to be left alone when space runs low
    } catch (e) { st = 'off'; again(); }
  }
  const words = () => ({
    ok: `<b>Ready.</b> The whole Bible, the reading page and the sphere are kept on this device${bytes ? `, ${(bytes / 1048576).toFixed(0)} MB` : ''}. They open with no signal, and every file was checked when it was saved.`,
    busy: 'Saving a copy on this device. It carries on while you read.', wait: 'A copy is saved on this device a few seconds after the site opens.',
    off: 'The copy couldn’t be finished just now. It tries again the next time you open the site with a signal.', no: 'This browser can’t keep a copy.' })[st];
  App.SIDES.home = {
    render() {
      const steps = onHome() ? '<p class="px">You’re using it from the Home Screen now.</p>'
        : apple ? '<ol class="steps"><li>In Safari, tap the <b>Share</b> button.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><p class="px">The Home Screen keeps its own check marks and notes. If you’ve already started here, save a backup first, then bring it back there.</p><div class="plc"><button class="chip" data-h="backup">Backup</button></div>'
        : ask ? '<div class="plc"><button class="chip gold" data-h="add">Add it to this device</button></div>' : '<p class="px">Look in your browser’s menu for “Install” or “Add to Home screen”.</p>';
      return { grp: 'Settings', title: 'Home Screen and no signal', back: () => App.openSide('settings'), html: `
        <div class="sec"><span><b>With no signal</b></span></div><p class="px" data-kept="${st}">${words()}</p>
        <p class="px">Listening, Hebrew and Greek, and maps still need a signal.</p>
        <div class="sec"><span><b>On your Home Screen</b></span></div>${steps}` };
    },
    click(e) {
      const h = e.target.closest('[data-h]')?.dataset.h;
      if (h === 'backup') App.backup.open();
      if (h === 'add' && ask) { ask.prompt(); ask.userChoice.finally(() => { ask = null; again(); }); }
    }
  };
  return { start, offer: apple && !onHome(), open: () => App.openSide('home') };
}
