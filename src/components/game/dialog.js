import { isNear } from "./physics";

// line = -1 means the conversation is closed
export function updateDialog(player, input, dialog, quest, npc) {
  if (!isNear(player, npc)) {
    dialog.line = -1;
  } else if (input.talkQueued) {
    if (dialog.line === -1) {
      // Choose the conversation based on quest progress
      if (!npc.thanksLines) dialog.lines = npc.lines;
      else if (quest.done) dialog.lines = npc.doneLines;
      else if (quest.hasMap) {
        dialog.lines = npc.thanksLines;
        quest.done = true;
      } else dialog.lines = npc.lines;
    }
    dialog.line = dialog.line + 1 < dialog.lines.length ? dialog.line + 1 : -1;
  }
  input.talkQueued = false;
}
