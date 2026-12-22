import { useEffect, useRef } from "react";
import { FADE_TIME, GROUND_Y, VIEW_H, VIEW_W } from "./constants";
import { draw, drawFade } from "./draw";
import { updateDialog } from "./dialog";
import { LEVELS } from "./levels";
import { atDoor, update, updateQuest } from "./physics";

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
    const dialog = { line: -1, lines: LEVELS.meadow.npc.lines };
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
        updateQuest(player, quest, level);
        updateDialog(player, input, dialog, quest, level.npc);
        if (keys.has("KeyW") && atDoor(player, level.door)) {
          travel = { time: 0, swapped: false };
          dialog.line = -1;
          player.walkTime = 0;
        }
      }

      draw(ctx, player, dialog, quest, level);
      if (travel) drawFade(ctx, travel);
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
