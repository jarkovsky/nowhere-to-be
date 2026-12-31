// A stand-in for a graphics card, for the game's own renderer to be run in Node: it draws nothing, and counts
// what it is given to keep and what is taken off it again.

/** What a card keeps, by the names its functions for them end in. */
const KINDS = ['Buffer', 'Texture', 'VertexArray', 'Program', 'Shader', 'Framebuffer', 'Renderbuffer'];

/**
 * A card with its `canvas` and `context`, to make a THREE.WebGLRenderer with. `kept(kind)` is how many of a kind it
 * has now, and `taken(kind)` how many were ever taken off it.
 */
export function createCard() {
  const held = Object.fromEntries(KINDS.map(kind => [kind, new Set()]));
  const taken = Object.fromEntries(KINDS.map(kind => [kind, 0]));
  const constants = new Map();
  const sources = new WeakMap();
  const parts = new WeakMap();
  /** The pictures a program's shaders say they read, which the renderer asks a card for by name. */
  const samplers = program => {
    const text = (parts.get(program) ?? []).map(shader => sources.get(shader) ?? '').join('\n');
    return [...new Set([...text.matchAll(/uniform\s+(?:\w+p\s+)?sampler2D\s+(\w+)\s*;/g)].map(([, name]) => name))];
  };
  const constant = name => {
    if (!constants.has(name)) constants.set(name, 100000 + constants.size);
    return constants.get(name);
  };
  const SAMPLER_2D = 0x8b5e;
  const answers = {
    getContextAttributes: () => ({ alpha: false, antialias: true, depth: true, stencil: false }),
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getParameter(name) {
      if (name === constant('VERSION')) return 'WebGL 2.0';
      if (name === constant('SHADING_LANGUAGE_VERSION')) return 'WebGL GLSL ES 3.00';
      return [constant('SCISSOR_BOX'), constant('VIEWPORT')].includes(name) ? [0, 0, 800, 600] : 16384;
    },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getError: () => 0,
    isContextLost: () => false,
    checkFramebufferStatus: () => constant('FRAMEBUFFER_COMPLETE'),
    shaderSource: (shader, text) => sources.set(shader, text),
    attachShader: (program, shader) => parts.set(program, [...(parts.get(program) ?? []), shader]),
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    getShaderParameter: () => true,
    getProgramParameter(program, name) {
      if (name === constant('ACTIVE_UNIFORMS')) return samplers(program).length;
      return name === constant('ACTIVE_ATTRIBUTES') ? 0 : true;
    },
    getActiveUniform: (program, k) => ({ name: samplers(program)[k], size: 1, type: SAMPLER_2D }),
    getUniformLocation: (_program, name) => ({ name }),
    getAttribLocation: () => -1,
    getUniformBlockIndex: () => 0,
  };
  for (const kind of KINDS) {
    answers[`create${kind}`] = () => {
      const one = { kind };
      held[kind].add(one);
      return one;
    };
    answers[`delete${kind}`] = one => {
      if (held[kind].delete(one)) taken[kind]++;
    };
  }
  const canvas = { width: 800, height: 600, style: {}, addEventListener() {}, removeEventListener() {} };
  const nothing = () => {};
  const context = new Proxy(
    {},
    {
      get(_target, name) {
        if (typeof name !== 'string') return undefined;
        if (name === 'canvas') return canvas;
        return /^[A-Z0-9_]+$/.test(name) ? constant(name) : (answers[name] ?? nothing);
      },
    },
  );
  canvas.getContext = () => context;
  return { canvas, context, kept: kind => held[kind].size, taken: kind => taken[kind] };
}
