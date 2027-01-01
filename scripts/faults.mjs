// The geometry checks run over every landmark and model by several workers side by side, as checking them one after
// the other takes a minute and a half: each builds the world's things for itself and takes the next one that is left.
// For `npm run geometry` and tests/geometry.test.js.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

/** Those that take longest, first, so that none of them is begun last and waited for. */
const SLOWEST = ['landmark.harbour'];
/** More of them than this gain nothing: the slowest landmark takes as long as all the rest shared out. */
const MOST = 6;

/**
 * The faults found in each landmark and model, by id, in the order of the lists: { id: [{ key, kind, message }, ...] },
 * `key` its name in the baseline.
 */
export function faultsEverywhere() {
  return new Promise((resolve, reject) => {
    const results = {};
    const workers = [];
    let [ids, left] = [null, null];
    const end = (finish, value) => {
      for (const worker of workers) worker.terminate();
      finish(value);
    };
    const next = worker => left.length && worker.postMessage(left.shift());
    for (let k = 0; k < Math.min(MOST, availableParallelism()); k++) {
      const worker = new Worker(fileURLToPath(import.meta.url));
      workers.push(worker);
      worker.on('error', error => end(reject, error));
      worker.on('message', ({ all, id, faults, failed }) => {
        if (failed) return end(reject, new Error(failed));
        if (all && !ids) [ids, left] = [all, [...SLOWEST, ...all.filter(one => !SLOWEST.includes(one))]];
        if (id) results[id] = faults;
        if (Object.keys(results).length === ids.length)
          return end(resolve, Object.fromEntries(ids.map(one => [one, results[one]])));
        next(worker);
      });
    }
  });
}

if (!isMainThread && parentPort) {
  await import('../tests/dom.js');
  const { checkOne, findingKey, idsToCheck } = await import('../src/dev/checks.js');
  parentPort.on('message', id => {
    try {
      const faults = checkOne(id).map(issue => ({ key: findingKey(issue), kind: issue.kind, message: issue.message }));
      parentPort.postMessage({ id, faults });
    } catch (error) {
      parentPort.postMessage({ failed: `${id}: ${error.stack}` });
    }
  });
  parentPort.postMessage({ all: idsToCheck() });
}
