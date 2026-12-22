import { GROUND_Y } from "./constants";

// One-way platforms: x = left edge, y = top surface, w = width
const MEADOW_PLATFORMS = [
  { x: 380, y: 290, w: 160 },
  { x: 600, y: 210, w: 140 },
  { x: 820, y: 130, w: 180 },
  { x: 1200, y: 280, w: 220 },
  { x: 1500, y: 195, w: 120 },
  { x: 1750, y: 285, w: 180 },
];

const CAVE_PLATFORMS = [
  { x: 300, y: 285, w: 140 },
  { x: 500, y: 200, w: 120 },
  { x: 950, y: 280, w: 200 },
  { x: 1250, y: 190, w: 160 },
];

// The collectible, resting on the highest ledge (y = its bottom edge)
const MAP_ITEM = { x: 910, y: 130 };

const GUIDE = {
  x: 1050, y: GROUND_Y, facing: -1, onGround: true, walkTime: 0,
  shirt: "#6a4c93",
  lines: [
    "Hey there, traveler!",
    "I dropped my map up on the ledges.",
    "Think you can jump up and find it?",
  ],
  thanksLines: ["My map! You found it!", "You're a real explorer."],
  doneLines: ["Thanks again, friend!"],
};

const HERMIT = {
  x: 700, y: GROUND_Y, facing: -1, onGround: true, walkTime: 0,
  shirt: "#2a9d8f",
  lines: ["A visitor! It's been years.", "Watch your step in here."],
};

// Add a new island by adding an entry here.
// item is drawn and can be picked up until quest.hasMap.
// An npc with thanksLines / doneLines changes script as the quest advances.
export const LEVELS = {
  meadow: {
    platforms: MEADOW_PLATFORMS,
    npc: GUIDE,
    item: MAP_ITEM,
    sky: "#8fd3f4", hills: "#a8d88f", dirt: "#8b5a2b", top: "#4caf50",
    door: { x: 2250, to: "cave", arriveX: 180 },
  },
  cave: {
    platforms: CAVE_PLATFORMS,
    npc: HERMIT,
    sky: "#2b2540", hills: "#3d3557", dirt: "#4a4458", top: "#77708c",
    door: { x: 90, to: "meadow", arriveX: 2180 },
  },
};
