import { FADE_TIME, GROUND_Y, VIEW_H, VIEW_W, WORLD_W } from "./constants";
import { atDoor, isNear } from "./physics";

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

function drawDoor(ctx, x) {
  ctx.fillStyle = "#5c3a21";
  ctx.fillRect(x - 32, GROUND_Y - 110, 64, 110);
  ctx.fillStyle = "#1f130a";
  ctx.fillRect(x - 24, GROUND_Y - 102, 48, 102);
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

export function draw(ctx, player, dialog, quest, level) {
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
  if (level.item && !quest.hasMap) drawMap(ctx, level.item.x, level.item.y);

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

export function drawFade(ctx, travel) {
  const alpha = 1 - Math.abs(travel.time / FADE_TIME - 0.5) * 2;
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0, alpha)})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
