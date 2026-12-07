// Keyboard and mouse input. Keys are read as a held set so the match
// can poll them each frame; presses (pass, shoot, pause, rematch) are
// consumed once through `pressed`. The mouse aims a pass: clicking
// passes toward the click, and the click point is kept for the HUD's
// suggested-pass arrow.

export function makeInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    clickX: 0,
    clickY: 0,
    pointerDown: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'pass',
  KeyX: 'shoot',
  KeyK: 'shoot',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyP: 'pause',
  KeyR: 'rematch',
  Enter: 'start',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'pass'].includes(action)) event.preventDefault();
    if (!input.keys.has(action)) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouseClicked = true;
    input.pointerDown = true;
  });
  window.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });
  // Losing focus must not leave a key stuck down.
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.clear();
  });
}

// Movement direction from the held keys, normalised. Returns null
// when no direction key is held.
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

export function consumePress(input, action) {
  if (input.pressed.has(action)) {
    input.pressed.delete(action);
    return true;
  }
  return false;
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
