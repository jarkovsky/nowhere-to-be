// Just enough of Web Audio to follow what the sound makes, starts, stops and lets go of, with no
// browser: every node made is kept by its kind, and the sources that are playing are `live`.

const STEP = 1 / 60;

export function fakeAudio({ sampleRate = 48000 } = {}) {
  const live = new Set();
  const made = [];
  const param = (value = 0) => ({
    value,
    targets: [],
    setTargetAtTime(to, at, time) {
      this.targets.push({ value: to, at, time });
      this.value = to;
    },
    setValueAtTime(to) {
      this.value = to;
    },
    linearRampToValueAtTime(to) {
      this.value = to;
    },
    exponentialRampToValueAtTime(to) {
      this.value = to;
    },
    cancelScheduledValues() {},
  });
  const node = (kind, more = {}) => {
    const entry = {
      kind,
      into: new Set(),
      gain: param(1),
      frequency: param(350),
      detune: param(),
      Q: param(1),
      pan: param(),
      playbackRate: param(1),
      connect(to) {
        this.into.add(to);
        return to;
      },
      disconnect(from) {
        if (from) this.into.delete(from);
        else this.into.clear();
      },
      ...more,
    };
    made.push(entry);
    return entry;
  };
  const source = kind =>
    node(kind, {
      setPeriodicWave() {},
      start(when = 0, from = 0) {
        this.started = true;
        this.startedAt = when;
        this.startedFrom = from;
        live.add(this);
        // A recording that is not looped ends of itself.
        if (this.buffer && !this.loop) this.end = Math.max(when, context.currentTime) + this.buffer.duration;
      },
      stop(at) {
        this.end = at ?? context.currentTime;
      },
    });
  const buffer = (channels, length, rate) => {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      length,
      sampleRate: rate,
      duration: length / rate,
      numberOfChannels: channels,
      getChannelData: i => data[i],
    };
  };
  const context = {
    currentTime: 0,
    sampleRate,
    state: 'running',
    destination: null,
    resume: () => Promise.resolve(),
    createGain: () => node('gain'),
    createBiquadFilter: () => node('filter'),
    createStereoPanner: () => node('panner'),
    createConvolver: () => node('convolver', { buffer: null, normalize: true }),
    createDynamicsCompressor: () =>
      node('compressor', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createMediaElementSource: () => node('element'),
    createPeriodicWave: () => ({}),
    createOscillator: () => source('oscillator'),
    createBufferSource: () => source('source'),
    createBuffer: buffer,
    /** A second of sound that is never silent, whatever the file, which it is `of` if the data says so. */
    decodeAudioData(data, resolve) {
      const decoded = buffer(1, sampleRate, sampleRate);
      decoded.getChannelData(0).fill(0.1);
      resolve(Object.assign(decoded, { of: data.of }));
    },
  };
  context.destination = node('out');
  return {
    context,
    out: context.destination,
    made,
    live,
    /** The nodes of a kind made so far. */
    of: kind => made.filter(entry => entry.kind === kind),
    /** Lets `seconds` go by, calling `each` every frame, with the sources that end on the way ending. */
    run(seconds, each = () => {}) {
      for (let t = 0; t < seconds; t += STEP) {
        context.currentTime += STEP;
        for (const playing of [...live]) {
          if (playing.end === undefined || playing.end > context.currentTime) continue;
          live.delete(playing);
          playing.onended?.();
        }
        each(context.currentTime);
      }
    },
    /** The nodes that still play into `to`, straight or through others. */
    reaching(to = context.destination) {
      const reaches = new Map();
      const reach = entry => {
        if (entry === to) return true;
        if (reaches.has(entry)) return reaches.get(entry);
        reaches.set(entry, false);
        const yes = [...entry.into].some(next => next && typeof next === 'object' && 'into' in next && reach(next));
        reaches.set(entry, yes);
        return yes;
      };
      return made.filter(entry => entry !== to && reach(entry));
    },
  };
}

/** A library like nature.js's whose files are there at once (or, with `late`, never). */
export function fakeLibrary(context, { late = false } = {}) {
  const buffers = new Map();
  const asked = [];
  const make = name => {
    if (!buffers.has(name)) buffers.set(name, context.createBuffer(1, context.sampleRate, context.sampleRate));
    buffers.get(name).getChannelData(0).fill(0.1);
    return buffers.get(name);
  };
  return {
    asked,
    forgotten: [],
    get: name => (late ? undefined : buffers.get(name)),
    want(name, then) {
      asked.push(name);
      if (late) return;
      const made = make(name);
      then?.(made);
    },
    keep(name) {
      asked.push(name);
    },
    forget(name) {
      this.forgotten.push(name);
      buffers.delete(name);
    },
  };
}
