// Global Steel's copy. The home page, the press kit, and the chat's knowledge
// pack all read it, so the game and the studio are described in one set of
// words everywhere.

// The hero shows this sentence on three lines on a wide screen. The press
// kit and the chat read it as one sentence.
export const pitchLines = [
  "Global Steel is a 2D run-and-gun platformer inspired by",
  "1980s Saturday-morning cartoons like Centurions and M.A.S.K.,",
  "and by arcade shooters like Contra.",
] as const;

export const description = `${pitchLines.join(" ")} Each level plays out like a "lost episode" of an unreleased show from the time.`;

// The home page's feature rows show squad, campaign, and upgrades. The press
// kit lists them all, in this order.
export const features = {
  squad: "Swap between Stormhammer, Nightblade, and Valkyrie, each with their own weapons and playstyle.",
  animation: "Hand-drawn, frame-by-frame animation in the style of 1980s Saturday-morning cartoons.",
  campaign: "Battle bosses and enemies across a globe-trotting campaign.",
  upgrades: "Earn points to unlock new weapons and gear upgrades that change how you play.",
  soundtrack: "The tropes of 1980s cartoons, down to a soundtrack from the era with its own theme song.",
} as const;

export const featureList = Object.values(features);

export const studio = [
  "Macondo Games is an independent game studio in India, founded by Mrinal Mech. It is making its first game, Global Steel.",
];
