// Written by scripts/chat-art.mts from art/chat/janice. Do not edit.

// The sprite sheet's grid, in frames.
export const sheetColumns = 6;
export const sheetRows = 4;
// The frame she rests on, with her mouth closed.
export const closedTile = 3;
// Every frame with her lips closed.
export const closedTiles = [3, 11, 12, 16, 21];
// The talking loop, frame by frame, as tiles of the sheet.
export const talkLoop = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 13, 13, 18, 18, 19, 19, 18, 18, 20, 20, 21, 21, 12, 12, 13];
