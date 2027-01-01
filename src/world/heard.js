// What something asks for of the models, listened to as it is made: for the censuses that say which models come after
// the first file (see vehicles/census.js and wildcensus.js).
import { hearModels } from './models.js';

/** What `make()` asks for, by name, in order. Whoever was listening hears it too. */
export function heardIn(make) {
  const names = new Set();
  const before = hearModels((name, spared) => {
    names.add(name);
    before?.(name, spared);
  });
  try {
    make();
  } finally {
    hearModels(before);
  }
  return [...names].sort();
}
