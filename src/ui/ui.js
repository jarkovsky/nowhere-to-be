// The DOM side of the game: title screen, pause menu, garage, map and toasts. It is made
// for a small child who can't read yet, so everything is a picture to tap; the words
// are labels for screen readers. It knows nothing about Three.js; the game talks to
// it through callbacks.
import { CRUISE_SPEED_NAMES } from '../core/driving.js';
import { CAR_COLORS } from '../vehicles/car.js';
import { COLORS, DECORATIONS, RESPONDERS, VEHICLES } from '../core/journal.js';
import { roofArt } from './art.js';
import { carriesBikes } from '../vehicles/bikes.js';
import { badgeMarkup } from './mapart.js';
import { leaveTitle } from './title.js';

const $ = id => document.getElementById(id);

const LABELS = {
  vehicles: {
    offroader: 'Off-roader',
    pickup: 'Pickup',
    van: 'Camper van',
    tractor: 'Tractor',
    lorry: 'Lorry',
    hyundai: 'Rally car',
    mercedes: 'Racing coupe',
    miata: 'Roadster',
    flatbed: 'Flatbed with a digger',
    expedition: 'Expedition truck',
    towtruck: 'Tow truck',
    shorty: 'Little four-by-four',
    sixwheeler: 'Six-wheeled truck',
    crawler: 'Rock crawler',
    mountaintruck: 'Mountain truck',
    police: 'Police car',
    ambulance: 'Ambulance',
    fireengine: 'Fire engine',
    rv: 'Rapid-response car',
    dunebuggy: 'Dune buggy',
  },
  colors: { orange: 'Orange', sage: 'Sage', blue: 'Blue', berry: 'Berry', yellow: 'Yellow', rainbow: 'Rainbow' },
  decorations: { flag: 'Flag', teddy: 'Teddy', tent: 'Roof tent', bikes: 'Bikes' },
  tilt: {
    off: '',
    permission: 'Allow motion access when asked.',
    waiting: 'Hold your device like a steering wheel.',
    ready: '',
    upright: 'Lift the screen up a little to steer.',
    insecure: 'Tilt needs the game to be opened over HTTPS.',
    unsupported: "This device doesn't report its tilt.",
    denied: 'Motion access was not allowed.',
    unavailable: 'No motion readings came through. Try again.',
  },
};

/** The round buttons at the bottom in the middle, in order from the left as they stand side by side. */
const BADGES = ['beacon', 'siren', 'unhitch', 'unload'];

/** Stands the round buttons at the bottom that are showing side by side, in the middle together. */
function placeBadges() {
  const shown = BADGES.map(id => $(id)).filter(button => !button.hidden);
  // Each is 72 pixels across, with 16 between them.
  shown.forEach((button, i) => (button.style.marginLeft = `${i * 88 - (shown.length * 88 - 16) / 2}px`));
}

/** Shows one of the round buttons at the bottom in the middle with `picture` on it, or hides it with null. */
function badgeButton(button, picture) {
  button.hidden = !picture;
  if (picture && button.dataset.picture !== picture.id) {
    button.dataset.picture = picture.id;
    button.style.setProperty('--badge', picture.color);
    button.innerHTML = badgeMarkup(picture);
  }
  placeBadges();
}

/** `pictures` has the garage's pictures of the vehicles (see pictures.js). */
export function createUI({ journal, pictures, on }) {
  const menu = $('menu');
  let toastTimer = null;
  let showroom = false;
  let mapOpen = false;
  let waiting = false;
  const toastQueue = [];

  // --- Title screen and HUD -------------------------------------------------------

  $('play').addEventListener('click', () => on.play());
  $('pause').addEventListener('click', () => on.pause());
  $('corner-map').addEventListener('click', () => on.openMap());
  for (const button of menu.querySelectorAll('[data-resume]')) button.addEventListener('click', () => on.resume());
  $('wake').addEventListener('click', () => on.wake());
  $('unhitch').addEventListener('click', () => on.unhitch());
  $('unload').addEventListener('click', () => on.unload());
  $('beacon').addEventListener('click', () => on.beacon());
  $('siren').addEventListener('click', () => on.siren());
  // Once it has shaken its head it is ready to again, and to pop in as usual when it next shows.
  $('unload').addEventListener('animationend', event => {
    if (event.animationName === 'refuse') event.currentTarget.classList.remove('refused');
  });
  menu.addEventListener('cancel', event => {
    event.preventDefault();
    if (!menu.querySelector('[data-page="main"]').hidden) on.resume();
    else showPage('main');
  });
  // Browsers may close a dialog on their own (e.g. a quick double Escape).
  menu.addEventListener('close', () => on.resume());
  // A tap on the game around the menu goes back to it. In the garage a drag there turns
  // the car instead, so only a tap that stays put counts.
  let pressedAt = null;
  const outside = event => {
    const box = menu.getBoundingClientRect();
    return (
      event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
    );
  };
  menu.addEventListener('pointerdown', event => {
    pressedAt = event.target === menu && outside(event) ? { x: event.clientX, y: event.clientY } : null;
  });
  menu.addEventListener('click', event => {
    if (event.target !== menu || !outside(event) || !pressedAt) return;
    if (Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) < 10) on.resume();
  });

  // --- Menu pages -----------------------------------------------------------------

  /** The garage shows the real car beside the menu panel. */
  function setShowroom(enabled) {
    if (enabled === showroom) return;
    showroom = enabled;
    menu.classList.toggle('showroom', enabled);
    on.showroom(enabled);
  }

  /** The map fills nearly the whole screen. */
  function setMapOpen(enabled) {
    if (enabled === mapOpen) return;
    mapOpen = enabled;
    menu.classList.toggle('map-open', enabled);
    on.map(enabled);
  }

  function showPage(name) {
    for (const page of menu.querySelectorAll('.menu-page')) page.hidden = page.dataset.page !== name;
    setShowroom(name === 'garage');
    setMapOpen(name === 'map');
    if (name === 'garage') renderGarage();
    menu.scrollTop = 0;
    menu.querySelector(`[data-page="${name}"] h2`)?.focus({ preventScroll: true });
  }
  for (const button of menu.querySelectorAll('[data-open]')) {
    button.addEventListener('click', () => showPage(button.dataset.open));
  }

  $('sound').addEventListener('click', () => on.sound());
  $('music').addEventListener('click', () => on.music());
  $('cruise').addEventListener('click', () => on.cruise());
  $('cruise-speed').addEventListener('click', () => on.cruiseSpeed());
  $('minimap').addEventListener('click', () => on.minimap());
  $('tilt').addEventListener('click', () => on.tilt());
  $('tilt-reverse').addEventListener('click', () => on.tiltReverse());
  $('camp').addEventListener('click', () => on.camp());
  $('home').addEventListener('click', () => on.home());
  $('fullscreen').addEventListener('click', () => on.fullscreen());

  /**
   * A row of picture buttons. `art(value)` draws each one, `isPressed(value)` marks the
   * chosen ones and `choose(value)` returns the change to save.
   */
  function choiceButtons(
    container,
    values,
    { label, art, isPressed, choose, style = () => '', isOff = () => false, isComing = () => false },
  ) {
    // One that is still on its way can't be pressed at all; one the chosen vehicle can't have can, and says no.
    container.innerHTML = values
      .map(
        value =>
          `<button data-value="${value}" aria-label="${label(value)}" aria-pressed="${isPressed(value)}"${isOff(value) ? ' aria-disabled="true"' : ''}${isComing(value) ? ' disabled' : ''} style="${style(value)}">${art(value)}</button>`,
      )
      .join('');
    for (const button of container.querySelectorAll('button')) {
      button.addEventListener('click', () => {
        // One that the chosen vehicle can't have shakes its head, as the load's button does.
        if (button.getAttribute('aria-disabled') === 'true') {
          button.classList.remove('refused');
          void button.offsetWidth;
          button.classList.add('refused');
          return;
        }
        on.choose(choose(button.dataset.value));
        renderGarage();
      });
      button.addEventListener('animationend', event => {
        if (event.animationName === 'refuse') button.classList.remove('refused');
      });
    }
  }

  /**
   * A vehicle's picture for its tile, or a soft shape in its place while it's being drawn. One whose model is
   * still on its way has the ring the play button has while the world is built, until it is here.
   */
  function vehiclePicture(vehicle, color) {
    if (pictures.coming(vehicle)) return '<span class="coming"></span>';
    const url = pictures.get(vehicle, color);
    if (!url) return '<span class="waiting"></span>';
    // The rainbow pictures change colour as the car does, but not the first responders', which keep theirs.
    const rainbow = color === 'rainbow' && !RESPONDERS.includes(vehicle);
    return `<img src="${url}" alt=""${rainbow ? ' class="rainbow"' : ''}>`;
  }

  const offeredColors = choices => COLORS.filter(c => c !== 'rainbow' || choices.rainbow);

  /** Asks for the garage's pictures in every paint on offer, the chosen one first. */
  function preparePictures() {
    const choices = journal.get();
    pictures.prepare(VEHICLES, [choices.color, ...offeredColors(choices)]);
  }

  function renderGarage() {
    const choices = journal.get();
    preparePictures();
    choiceButtons($('vehicle-options'), VEHICLES, {
      label: v => (pictures.coming(v) ? `${LABELS.vehicles[v]}, on its way` : LABELS.vehicles[v]),
      art: v => vehiclePicture(v, choices.color),
      isPressed: v => v === choices.vehicle,
      isComing: v => pictures.coming(v),
      choose: v => ({ vehicle: v }),
    });
    choiceButtons($('color-options'), offeredColors(choices), {
      label: c => LABELS.colors[c],
      art: () => '',
      isPressed: c => c === choices.color,
      choose: c => ({ color: c }),
      style: c => `--swatch:${CAR_COLORS[c] ?? 'transparent'}`,
    });
    // A first responder wears its own colours, so the paints step back while one is chosen, out
    // of reach, and come forward again for the other vehicles, still on the one chosen for them.
    const resting = RESPONDERS.includes(choices.vehicle);
    $('color-options').classList.toggle('resting', resting);
    $('color-options').inert = resting;
    // Roof items can be combined, so each button toggles its own item. The bikes are greyed out
    // for a vehicle that can't carry them, and stay chosen for the next one that can.
    const offBikes = d => d === 'bikes' && !carriesBikes(choices.vehicle);
    choiceButtons($('decoration-options'), DECORATIONS, {
      label: d => (offBikes(d) ? `${LABELS.decorations[d]}, not on this vehicle` : LABELS.decorations[d]),
      art: roofArt,
      isOff: offBikes,
      isPressed: d => choices.decorations.includes(d),
      choose: d => ({
        decorations: choices.decorations.includes(d)
          ? choices.decorations.filter(item => item !== d)
          : [...choices.decorations, d],
      }),
    });
  }

  /** A note if the car choices can't be saved. */
  function refreshMenu() {
    $('save-note').hidden = journal.isPersistent();
  }
  refreshMenu();

  // --- Toasts ---------------------------------------------------------------------

  function showNextToast() {
    const toast = $('toast');
    const next = toastQueue.shift();
    if (!next) {
      toast.hidden = true;
      toastTimer = null;
      return;
    }
    toast.classList.remove('leaving');
    toast.innerHTML = `${next.art ?? ''}<span><strong>${next.title}</strong><small>${next.detail}</small></span>`;
    toast.hidden = false;
    toastTimer = setTimeout(() => {
      toast.classList.add('leaving');
      toastTimer = setTimeout(showNextToast, 300);
    }, 2800);
  }

  return {
    ready(touch) {
      $('play').disabled = false;
      document.body.classList.toggle('touch', touch);
      if (touch) $('title-hint').textContent = $('title-hint').dataset.touch;
    },
    startPlaying() {
      document.body.classList.add('playing');
      leaveTitle();
      $('title-screen').hidden = true;
      $('hud').hidden = false;
      $('touch-controls').hidden = false;
    },
    openMenu({ nearCamp, camping }) {
      refreshMenu();
      preparePictures();
      $('camp').hidden = !nearCamp || camping;
      showPage('main');
      if (!menu.open) menu.showModal();
    },
    openPage(name) {
      if (!menu.open) menu.showModal();
      showPage(name);
    },
    /**
     * Puts the vehicles' pictures in the garage as they are drawn, in place of the shapes waiting for them, and
     * has a vehicle that has come since be one that can be chosen.
     */
    showPictures() {
      const { color } = journal.get();
      for (const coming of $('vehicle-options').querySelectorAll('.coming')) {
        const tile = coming.parentElement;
        const vehicle = tile.dataset.value;
        if (pictures.coming(vehicle)) continue;
        tile.disabled = false;
        tile.setAttribute('aria-label', LABELS.vehicles[vehicle]);
        coming.outerHTML = vehiclePicture(vehicle, color);
      }
      for (const waiting of $('vehicle-options').querySelectorAll('.waiting')) {
        const vehicle = waiting.parentElement.dataset.value;
        if (pictures.get(vehicle, color)) waiting.outerHTML = vehiclePicture(vehicle, color);
      }
    },
    closeMenu() {
      setShowroom(false);
      setMapOpen(false);
      if (menu.open) menu.close();
    },
    isMenuOpen: () => menu.open,
    toast(entry) {
      toastQueue.push(entry);
      if (!toastTimer) showNextToast();
    },
    setSwitch(id, on) {
      $(id).setAttribute('aria-checked', String(on));
      // With cruise control on, the car drives itself: the pedal for going forward isn't needed.
      if (id === 'cruise') document.body.classList.toggle('cruising', on);
      // Leaning the screen back reverses while tilt steers: the reverse pedal isn't needed then.
      if (id === 'tilt-reverse') document.body.classList.toggle('lean-reverse', on);
    },
    /** Shows which step of the cruise speed is chosen (0 slow, 1 medium, 2 fast). */
    setCruiseSpeed(step) {
      const button = $('cruise-speed');
      button.dataset.step = String(step + 1);
      button.setAttribute('aria-label', `Cruise speed: ${CRUISE_SPEED_NAMES[step]}`);
    },
    setTilt(state) {
      $('tilt').setAttribute('aria-checked', String(state.enabled || state.pending));
      $('tilt-reverse').hidden = !state.enabled;
      const message = LABELS.tilt[state.status];
      $('tilt-status').textContent = message;
      $('tilt-status').hidden = !message;
      document.body.classList.toggle('tilting', state.enabled);
    },
    /**
     * Shows the button that leaves the trailer on the car, with its picture (see TOW_PICTURES), or hides
     * it with null; `label` says what it does when it is for something else, such as a car on a tow truck's lift.
     */
    setUnhitch(picture, label = 'Leave the trailer here') {
      badgeButton($('unhitch'), picture);
      $('unhitch').setAttribute('aria-label', label);
    },
    /** Shows the button that puts the car's load down, with its picture (see LOAD_PICTURES), or hides it with null. */
    setUnload(picture) {
      badgeButton($('unload'), picture);
    },
    /**
     * Shows the blue lamps' button while a first responder is driven (`shown`), lit while they flash
     * (`on`), and beside it, only while they flash, the siren's, lit while it sounds (`sounding`).
     */
    setBeacon(shown, on = false, sounding = on) {
      $('beacon').hidden = !shown;
      $('beacon').setAttribute('aria-pressed', String(on));
      $('siren').hidden = !(shown && on);
      $('siren').setAttribute('aria-pressed', String(sounding));
      placeBadges();
    },
    /** Shows, while the car waits for a far land that is still on its way, that something is loading. */
    setWaiting(on) {
      if (on === waiting) return;
      waiting = on;
      $('waiting').classList.toggle('on', on);
    },
    /** The load's button shakes its head: there is nowhere beside the car to put the load down. */
    refuseUnload() {
      const button = $('unload');
      button.classList.remove('refused');
      void button.offsetWidth;
      button.classList.add('refused');
    },
    setCamping(camping) {
      document.body.classList.toggle('camping', camping);
      $('wake').hidden = !camping;
      refreshMenu();
    },
  };
}
