import './ui/style.css';
import { pictureShown, showWorld, stage } from './ui/title.js';

// Both are asked for at once, so the world worked out ahead of time is being fetched while the
// rest of the game loads. The picture of the world is on the screen already, behind the title.
const loaded = Promise.all([import('./game.js'), import('./world/compiled.js')]);

/**
 * The browser's sound, which can take a moment to wake the first time, with the page able to do
 * nothing else meanwhile: so it is woken once the picture is up and while the files are on their
 * way, rather than as the game is played. It stays silent until then (see audio.js).
 */
function wakeAudio() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    return AudioContext ? new AudioContext() : null;
  } catch {
    return null;
  }
}

try {
  const [[{ createGame }], audio] = await Promise.all([loaded, pictureShown().then(wakeAudio)]);
  await stage('files');
  await createGame(document.getElementById('world'), { stage, audio });
  showWorld();
} catch (error) {
  console.error(error);
  document.getElementById('loading')?.remove();
  document.getElementById('error').hidden = false;
}
