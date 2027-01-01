// Which of the wild animals' models come after the first file, heard from the game's own code when it is built (see
// scripts/world.mjs), as the vehicles' are (see vehicles/census.js): those of the kinds that are not in sight of where
// the game starts (see wildkinds.js), unless something asks for the same model outright. So it follows from where an
// animal lives: one added by the start is there from the start, and any other comes in its own pack by itself.
import * as THREE from 'three';
import { waitsForPlay } from './landmarks/index.js';
import { heardIn } from './heard.js';
import { ifHere } from './models.js';
import { metAtOnce, wildPack } from './wildkinds.js';
import { createWildlife } from './wildlife.js';
import { WILD } from './wildsets.js';

/**
 * The models each kind that is not there from the start asks for, by the id of its pack. What is asked for outright as the
 * animals are made, by the herds, the farms and the kinds met at once, is heard by whoever is listening.
 */
export function wildCensus() {
  createWildlife(new THREE.Scene());
  const wild = {};
  for (const [set, kinds] of Object.entries(WILD))
    for (const [name, kind] of Object.entries(kinds))
      if (!metAtOnce(kind)) wild[wildPack(set, name)] = heardIn(() => ifHere(() => kind.make(new THREE.Scene())));
  return wild;
}

/**
 * Those models that come after the first file, each with the id of its pack: the first kind to ask for one has it.
 * `wild` is what `wildCensus` gave, `census` the places (see landmarkCensus), `asked` every model that something asked
 * for outright, and `late` those that come with the vehicles already.
 */
export function wildThatWaits(wild, census, asked = new Set(), late = {}) {
  const there = new Set(asked);
  for (const [name, known] of Object.entries(census))
    if (!waitsForPlay(name, known)) for (const model of known.models ?? []) there.add(model);
  const waiting = {};
  for (const [pack, models] of Object.entries(wild))
    for (const model of models) if (!there.has(model) && !late[model]) waiting[model] ??= pack;
  return waiting;
}
