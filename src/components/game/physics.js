import { GRAVITY, GROUND_Y, JUMP_SPEED, MOVE_SPEED, TALK_RANGE, WORLD_W } from "./constants";

export const atDoor = (player, door) =>
  player.onGround && player.y === GROUND_Y && Math.abs(player.x - door.x) < 40;

export const isNear = (player, npc) =>
  Math.abs(player.x - npc.x) < TALK_RANGE && Math.abs(player.y - npc.y) < 40;

// Picks up the level's item when the player touches it
export function updateQuest(player, quest, level) {
  const item = level.item;
  if (
    item &&
    !quest.hasMap &&
    Math.abs(player.x - item.x) < 30 &&
    Math.abs(player.y - item.y) < 40
  ) {
    quest.hasMap = true;
  }
}

export function update(player, keys, input, dt, level) {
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
