import { useEffect, useRef } from "react";

// Screen and world size (in game units; the canvas scales to fit its container)
const VIEW_W = 800;
const VIEW_H = 450;
const WORLD_W = 2400;
const GROUND_Y = 370;

// Tune these to change how the game feels
const MOVE_SPEED = 260;   // units per second
const JUMP_SPEED = 620;   // initial upward velocity
const GRAVITY = 1600;     // units per second squared

// One-way platforms: x = left edge, y = top surface, w = width
const MEADOW_PLATFORMS = [
  { x: 380, y: 290, w: 160 },
  { x: 600, y: 210, w: 140 },
  { x: 820, y: 130, w: 180 },
  { x: 1200, y: 280, w: 220 },
  { x: 1500, y: 195, w: 120 },
  { x: 1750, y: 285, w: 180 },
];

const TALK_RANGE = 90;

const NPC = {
  x: 1050, y: GROUND_Y, facing: -1, onGround: true, walkTime: 0,
  shirt: "#6a4c93",
  lines: [
    "Hey there, traveler!",
    "I dropped my map up on the ledges.",
    "Think you can jump up and find it?",
  ],
};

const THANKS_LINES = ["My map! You found it!", "You're a real explorer."];
const DONE_LINES = ["Thanks again, friend!"];

// The collectible, resting on the highest ledge (y = its bottom edge)
const MAP_ITEM = { x: 910, y: 130 };

// Picks up the map when the player touches it
function updateQuest(player, quest) {
  if (
    !quest.hasMap &&
    Math.abs(player.x - MAP_ITEM.x) < 30 &&
    Math.abs(player.y - MAP_ITEM.y) < 40
  ) {
    quest.hasMap = true;
  }
}

function drawMap(ctx, x, y) {
  ctx.fillStyle = "#f7e3a1";
  ctx.fillRect(x - 16, y - 24, 32, 22);
  ctx.strokeStyle = "#8b5a2b";
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 16, y - 24, 32, 22);
  ctx.strokeStyle = "#e4572e"; // X marks the spot
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 18);
  ctx.lineTo(x + 10, y - 9);
  ctx.moveTo(x + 10, y - 18);
  ctx.lineTo(x + 2, y - 9);
  ctx.stroke();
}

const HERMIT = {
  x: 700, y: GROUND_Y, facing: -1, onGround: true, walkTime: 0,
  shirt: "#2a9d8f",
  lines: ["A visitor! It's been years.", "Watch your step in here."],
};

// Add a new island by adding an entry here
const LEVELS = {
  meadow: {
    platforms: MEADOW_PLATFORMS,
    npc: NPC,
    sky: "#8fd3f4", hills: "#a8d88f", dirt: "#8b5a2b", top: "#4caf50",
    door: { x: 2250, to: "cave", arriveX: 180 },
  },
  cave: {
    platforms: [
      { x: 300, y: 285, w: 140 },
      { x: 500, y: 200, w: 120 },
      { x: 950, y: 280, w: 200 },
      { x: 1250, y: 190, w: 160 },
    ],
    npc: HERMIT,
    sky: "#2b2540", hills: "#3d3557", dirt: "#4a4458", top: "#77708c",
    door: { x: 90, to: "meadow", arriveX: 2180 },
  },
};

const FADE_TIME = 0.8; // seconds for a full fade out and in

const atDoor = (player, door) =>
  player.onGround && player.y === GROUND_Y && Math.abs(player.x - door.x) < 40;

function drawDoor(ctx, x) {
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(x - 32, GROUND_Y - 110, 64, 110);
  ctx.fillStyle = "#1f130a";
  ctx.fillRect(x - 24, GROUND_Y - 102, 48, 102);
}

const isNear = (player, npc) =>
  Math.abs(player.x - npc.x) < TALK_RANGE && Math.abs(player.y - npc.y) < 40;

// line = -1 means the conversation is closed
function updateDialog(player, input, dialog, quest, npc) {
  if (!isNear(player, npc)) {
    dialog.line = -1;
  } else if (input.talkQueued) {
    if (dialog.line === -1) {
      // Choose the conversation based on quest progress
      if (npc !== NPC) dialog.lines = npc.lines;
      else if (quest.done) dialog.lines = DONE_LINES;
      else if (quest.hasMap) {
        dialog.lines = THANKS_LINES;
        quest.done = true;
      } else dialog.lines = NPC.lines;
    }
    dialog.line = dialog.line + 1 < dialog.lines.length ? dialog.line + 1 : -1;
  }
  input.talkQueued = false;
}

function drawBubble(ctx, text, x, y) {
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - w / 2, y - 18, w, 36);
  ctx.beginPath(); // little tail pointing at the speaker
  ctx.moveTo(x - 8, y + 18);
  ctx.lineTo(x, y + 30);
  ctx.lineTo(x + 8, y + 18);
  ctx.fill();
  ctx.fillStyle = "#1f2a44";
  ctx.fillText(text, x, y);
}

function update(player, keys, input, dt, level) {
  const dir = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  player.vx = dir * MOVE_SPEED;
  if (dir !== 0) player.facing = dir;

  if (input.jumpQueued && player.onGround) {
    player.vy = -JUMP_SPEED;
    player.onGround = false;
  }
  input.jumpQueued = false;

  const prevY = player.y;
  player.onGround = false;
  player.vy += GRAVITY * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Ground collision (player.y is the position of the feet)
  if (player.y >= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = 0;
    player.onGround = true;
  }

  // Platform collision: only land when falling onto the top surface
  const reach = player.width / 4;
  for (const plat of level.platforms) {
    const overlaps =
      player.x + reach > plat.x && player.x - reach < plat.x + plat.w;
    if (overlaps && player.vy >= 0 && prevY <= plat.y && player.y >= plat.y) {
      player.y = plat.y;
      player.vy = 0;
      player.onGround = true;
    }
  }

  // Keep the player inside the world
  const half = player.width / 2;
  player.x = Math.max(half, Math.min(WORLD_W - half, player.x));

  // Walk animation timer
  player.walkTime = dir !== 0 && player.onGround ? player.walkTime + dt : 0;
}

function drawPlayer(ctx, p) {
  const swing = Math.sin(p.walkTime * 12) * 10;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.facing, 1); // flip when facing left
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1f2a44";
  ctx.lineWidth = 8;

  // Legs (tucked while jumping)
  ctx.beginPath();
  ctx.moveTo(-5, -28);
  ctx.lineTo(p.onGround ? -5 - swing : -12, p.onGround ? -4 : -10);
  ctx.moveTo(5, -28);
  ctx.lineTo(p.onGround ? 5 + swing : 14, p.onGround ? -4 : -12);
  ctx.stroke();

  // Body
  ctx.fillStyle = p.shirt || "#e4572e";
  ctx.fillRect(-12, -52, 24, 26);

  // Big head, Poptropica style
  ctx.fillStyle = "#f3c29b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -72, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = "#1f2a44";
  ctx.beginPath();
  ctx.arc(4, -74, 3, 0, Math.PI * 2);
  ctx.arc(14, -74, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw(ctx, player, dialog, quest, level) {
  const npc = level.npc;
  // Camera follows the player but stops at the world edges
  const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W / 2));

  // Sky
  ctx.fillStyle = level.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Distant hills scroll slower than the ground (parallax)
  ctx.fillStyle = level.hills;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(i * 330 - camX * 0.4, GROUND_Y + 60, 180, 0, Math.PI * 2);
    ctx.fill();
  }

  // Everything below is in world coordinates
  ctx.save();
  ctx.translate(-camX, 0);

  ctx.fillStyle = level.dirt;
  ctx.fillRect(0, GROUND_Y, WORLD_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = level.top;
  ctx.fillRect(0, GROUND_Y, WORLD_W, 16);

  for (const plat of level.platforms) {
    ctx.fillStyle = level.dirt;
    ctx.fillRect(plat.x, plat.y, plat.w, 18);
    ctx.fillStyle = level.top;
    ctx.fillRect(plat.x, plat.y, plat.w, 7);
  }

  drawDoor(ctx, level.door.x);
  if (npc === NPC && !quest.hasMap) drawMap(ctx, MAP_ITEM.x, MAP_ITEM.y);

  drawPlayer(ctx, npc);
  drawPlayer(ctx, player);

  if (dialog.line >= 0) {
    drawBubble(ctx, dialog.lines[dialog.line], npc.x, npc.y - 128);
  } else if (isNear(player, npc)) {
    drawBubble(ctx, "Press E to talk", npc.x, npc.y - 128);
  } else if (atDoor(player, level.door)) {
    drawBubble(ctx, "Press W to enter", level.door.x, GROUND_Y - 150);
  }
  ctx.restore();

  // Inventory (screen coordinates, so it stays put as the camera moves)
  if (quest.hasMap && !quest.done) drawMap(ctx, 30, 40);
}

export default function Game() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    // Game state lives outside React state so we don't re-render every frame
    const player = {
      x: 200, y: GROUND_Y, vx: 0, vy: 0, width: 44,
      facing: 1, onGround: true, walkTime: 0,
    };
    const keys = new Set();
    const input = { jumpQueued: false, talkQueued: false };
    const dialog = { line: -1, lines: NPC.lines };
    const quest = { hasMap: false, done: false };
    let level = LEVELS.meadow;
    let travel = null; // set while fading between islands

    const onKeyDown = (e) => {
      if (e.code === "Space") {
        e.preventDefault(); // stop the page from scrolling
        if (!e.repeat) input.jumpQueued = true;
      }
      if (e.code === "KeyE" && !e.repeat) input.talkQueued = true;
      keys.add(e.code);
    };
    const onKeyUp = (e) => keys.delete(e.code);
    const onBlur = () => keys.clear(); // avoid "stuck" keys after alt-tab

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let frameId;
    let last = performance.now();

    const loop = (now) => {
      // Cap dt so the player doesn't teleport after a background tab
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      if (travel) {
        travel.time += dt;
        // Swap islands at the midpoint, while the screen is black
        if (!travel.swapped && travel.time >= FADE_TIME / 2) {
          player.x = level.door.arriveX;
          level = LEVELS[level.door.to];
          travel.swapped = true;
        }
        if (travel.time >= FADE_TIME) travel = null;
        input.jumpQueued = input.talkQueued = false;
      } else {
        update(player, keys, input, dt, level);
        if (level === LEVELS.meadow) updateQuest(player, quest);
        updateDialog(player, input, dialog, quest, level.npc);
        if (keys.has("KeyW") && atDoor(player, level.door)) {
          travel = { time: 0, swapped: false };
          dialog.line = -1;
          player.walkTime = 0;
        }
      }

      draw(ctx, player, dialog, quest, level);
      if (travel) {
        const alpha = 1 - Math.abs(travel.time / FADE_TIME - 0.5) * 2;
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0, alpha)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={VIEW_W}
      height={VIEW_H}
      aria-label="Game. Press A and D to move, spacebar to jump, E to talk, W to enter doors."
      style={{ display: "block", width: "100%", maxWidth: VIEW_W, margin: "0 auto" }}
    />
  );
}