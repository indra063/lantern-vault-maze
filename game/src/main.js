// Boot and the one loop: fixed 1/60 steps, screens for title, play,
// pause, level-clear, game over and victory. Keyboard and mouse both
// drive the same world; ?seed=N fixes the mazes and ?shot=NAME stages
// a screenshot scene and sets window.__shotReady when painted.

import { BEST_KEY, LEVELS, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BOMB, EVENT_GAME_OVER, EVENT_HURT, EVENT_KEY, EVENT_LEVEL_CLEAR,
  EVENT_LOCKED, EVENT_PICKUP, createWorld,
} from './world.js';
import {
  ACTION_BOMB, ACTION_CHALK, ACTION_CONFIRM, ACTION_FLARE, ACTION_MUTE,
  ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_LEVEL_CLEAR, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_VICTORY, cameraFor, createRenderer,
} from './render.js';
import { TOOL_BUTTONS } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window */ }
}

function paint(screen, best, now) {
  world.state._lightRadius = world.lightRadius();
  world.state._mapPercent = world.mapPercent();
  renderer.draw(world.state, screen, best, now);
}

if (shot) {
  const screen = stageShot(shot, world);
  let painted = 0;
  const frame = () => {
    paint(screen, 4200, 12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(frame);
    else window.__shotReady = true;
  };
  requestAnimationFrame(frame);
} else {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastStepCell = '';

  const announce = (text) => { status.textContent = text; };

  function startRun() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Descending into Vault 1. Find the brass key, then the golden exit.');
  }

  function handleEvents(events) {
    if (events & EVENT_KEY) audio.key();
    else if (events & EVENT_BOMB) audio.bomb();
    else if (events & EVENT_HURT) audio.hurt();
    else if (events & EVENT_LOCKED) audio.locked();
    else if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_LEVEL_CLEAR) {
      audio.clear();
      if (world.state.score > best) { best = world.state.score; saveBest(best); }
      screen = world.state.levelIndex >= LEVELS.length - 1 ? SCREEN_VICTORY : SCREEN_LEVEL_CLEAR;
      announce(screen === SCREEN_VICTORY ? 'Victory! All six vaults escaped.' : 'Vault cleared!');
    }
    if (events & EVENT_GAME_OVER) {
      audio.over();
      if (world.state.score > best) { best = world.state.score; saveBest(best); }
      screen = SCREEN_OVER;
      announce('Game over. The lantern goes out.');
    }
  }

  const input = createInput(canvas, (x, y) => {
    if (screen !== SCREEN_PLAY) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) startRun();
      else if (screen === SCREEN_LEVEL_CLEAR) {
        world.loadLevel(world.state.levelIndex + 1, true);
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    const button = TOOL_BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) { handleEvents(world.useTool(button.id)); return; }
    if (x < VIEW.playWidth) {
      const { cell, offsetX, offsetY } = cameraFor(world.state);
      const cx = Math.floor((x - offsetX) / cell);
      const cy = Math.floor((y - offsetY) / cell);
      world.walkTo(cx, cy);
    }
  });

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (nowMs - last) / 1000);
    last = nowMs;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startRun();
    else if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) startRun();
      else if (screen === SCREEN_LEVEL_CLEAR) {
        world.loadLevel(world.state.levelIndex + 1, true);
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if ((actions & ACTION_PAUSE) && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if ((actions & ACTION_PAUSE) && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;

    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_FLARE) handleEvents(world.useTool('flare'));
      if (actions & ACTION_CHALK) handleEvents(world.useTool('chalk'));
      if (actions & ACTION_BOMB) handleEvents(world.useTool('bomb'));
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        handleEvents(world.step(STEP, input.direction()));
        if (screen !== SCREEN_PLAY) break;
      }
      const cellNow = `${Math.floor(world.state.player.x)},${Math.floor(world.state.player.y)}`;
      if (cellNow !== lastStepCell) { lastStepCell = cellNow; audio.step(); }
    }
    paint(screen, best, nowMs / 1000);
  }
  requestAnimationFrame(frame);
}
