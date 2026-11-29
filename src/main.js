import './ui/style.css';
import { createLoading } from './ui/loading.js';

const loading = createLoading();
loading.start();

try {
  // Both are asked for at once, so the world worked out ahead of time is being fetched while the
  // rest of the game loads. The title screen is on the screen already, with its car on the trail.
  const [{ createGame }] = await Promise.all([import('./game.js'), import('./world/compiled.js')]);
  await loading.stage('files');
  await createGame(document.getElementById('world'), loading);
  loading.finish();
} catch (error) {
  console.error(error);
  loading.fail();
  document.getElementById('error').hidden = false;
}
