// The sets of wild animals there are, by name, each { kind: { at, make } } (see wildkinds.js): for whoever wants their packs.
import { KINDS } from './critters.js';
import { FOREST_KINDS } from './forestcritters.js';
import { GORGE_KINDS } from './gorgecritters.js';

export const WILD = { valley: KINDS, forest: FOREST_KINDS, gorge: GORGE_KINDS };
