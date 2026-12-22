// Tuning: the numbers worth playing with.

export const TUNE = {
  playerSpeed: 190, playerHp: 100, regen: .35, pickup: 95,
  xpNeed: l => Math.round(l * 3 + 4.8 * Math.min(l, 10) ** 2 + Math.max(0, l - 10) * 40), // xp to go from level l to l+1
  hordeMax: 110, horde: p => 13 + p * 54, // awake enemies wanted at once (p = progress 0-1)
  waiting: z => 52 + z * 12, ambush: z => 26 + z * 12, // each stretch holds this many enemies, then it is empty (z = stretch + map)
  threat: p => 1 + p * 1.4 + Math.max(0, p - 1) * 1.3, // enemy health multiplier; p = maps crossed so far, 0 to 5
  harm: p => 1 + .5 * Math.min(p, 1.5) + .2 * Math.max(0, p - 1.5), // enemy damage multiplier, same p
  segs: 12, xpMap: m => 1 + m * .9, // map length in segments (one gate per 3); XP multiplier per map
  guard1: [.5, .8, 1.5, 2.2], guard: 1, // gate guards: health level on map 1; share of the threat scale after that
  powerPrice: r => 1000 + r * 50, gamblePrice: n => 600 + n * 300, reroll: 120, // camp store (r = current rank, n = gambles so far)
  dashTime: .2, dashSpeed: 700, dashCd: 2.5, dashMax: 2, dashRare: .08, // dodge: seconds, speed, cooldown
  leapMax: 4, leapGap: .22, missStun: .6, // monsters attacking at once, seconds between starts, how long a miss leaves them stuck
  hurt: 1.45, // all damage to the player is multiplied by this
  fireEvery: .65, // seconds between burns while standing in fire
  shootMax: 2, orbSpeed: 215, // acolytes casting at once, how fast their orbs fly
  restBelow: .5, restHeal: .5, // below this share of health, a level-up also offers to heal this share instead of a power
  lingerAfter: 35, roamPerZone: 2, itemChance: .25, // seconds without progress before the drowned rise; elites per stretch; chance a slain pack drops an item
  bluePrice: 30, yellowPrice: 44, creditRate: p => 1 + p * .7, dryLimit: 45, // spawn director
};
