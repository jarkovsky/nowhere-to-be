import './ui/style.css';
import { firstFiles } from './core/insist.js';
import { pictureShown, ringTurns, showPlay, stage, stillWaiting } from './ui/title.js';

firstFiles.listen(news => stillWaiting(news, () => (news.answered ? location.reload() : firstFiles.now())));

// All are asked for at once, so the world worked out ahead of time and the models made in Blender
// are being fetched while the rest of the game loads. Reading the scripts keeps the page busy, at once
// where the browser still has them from last time: so first the title is on the screen and its ring turns.
const loaded = ringTurns().then(() =>
  Promise.all([import('./game.js'), import('./world/compiled.js'), import('./world/models.js')]),
);

/**
 * The browser's sound, which can take a moment to wake the first time, with the page able to do
 * nothing else meanwhile. Where the browser can, it is made without the speakers and given them
 * afterwards, which holds nothing up. It is woken once the picture is up and while the files are on
 * their way, rather than as the game is played, and stays silent until then (see audio.js).
 */
async function wakeAudio() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!AudioContext.prototype.setSinkId) return new AudioContext();
    const context = new AudioContext({ sinkId: { type: 'none' } });
    try {
      await context.setSinkId('');
      return context;
    } catch {
      context.close();
      return new AudioContext();
    }
  } catch {
    return null;
  }
}

try {
  const [[{ createGame }], audio] = await Promise.all([loaded, pictureShown().then(wakeAudio)]);
  await stage('files');
  await createGame(document.getElementById('world'), { stage, audio });
  showPlay();
} catch (error) {
  console.error(error);
  document.getElementById('loading')?.remove();
  document.getElementById('error').hidden = false;
}
