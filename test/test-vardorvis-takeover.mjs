// A run that takes over a recorded Vardorvis fight (client/engine/recordingTakeover.js, encounters/vardorvis/
// takeover.js) plays on from the recording's moment: his hitpoints and tile, his next slot, the axes in flight
// and the next set, the bleed of a cut, the heads' gazes and the cracks still to erupt, the darts and the
// strangle. The recording is written here, in the format the Outside plugin and Encounter Recorder write
// (format 6), as an awakened fight whose timings are those of the recorded ones (tools/check-recording-
// takeover.mjs checks a takeover against real recordings, which are never committed). Needs no cache.
import assert from "node:assert/strict";
import { installHooks } from "../tools/determinism/node-hooks.mjs";

installHooks();
globalThis.self ??= globalThis;
globalThis.location ??= { pathname: "/" };
const { buildSimulationEngine } = await import("../client/engine/createSimulationEngine.js");
const { parseRecording } = await import("../client/engine/gameRecording.js");
const { takeOverRecording } = await import("../client/engine/recordingTakeover.js");

const objTypeLoader = { load: (id) => ({ id, name: "item " + id, stackable: false, weight: 0, noted: false }) };
const id = { boss: 12223, tendril: 12225, head: 12226, axe: 12227 };
const anim = { slash: 10340, dart: 10341, strangleStart: 10342, strangleHold: 10343, strangleEnd: 10344, death: 10346 };
const world = ([x, y]) => ({ x: x + 17 * 64, y: y + 53 * 64, p: 0 });
const dirOf = ([x, y]) => [Math.sign(41 - (x + 1)), Math.sign(26 - (y + 1))];
const axeTravel = [0, 2, 4, 6, 7];

// The fight, on the ritual site's tiles. He stands at 37,29 and the player beside him at 39,29, but where `me` says.
function writeFight({ maxHp = 1400 } = {}) {
  const lastTick = 160;
  const me = new Map([[99, [37, 31]], [100, [37, 31]], [101, [37, 31]], [102, [37, 31]]]);
  const meAt = (t) => me.get(t) ?? [39, 29];
  const bossHits = [[8, 50, 16], [10, 1, 6], [11, 2, 16], [50, 300, 16], [90, 200, 16], [148, 2000, 16]];
  const bossAnims = new Map();
  for (let t = 9; t <= 114; t += 5) bossAnims.set(t, anim.slash);
  for (const [t, a] of [[119, anim.dart], [120, anim.dart], [121, anim.slash], [126, anim.strangleStart], [128, anim.strangleHold], [131, anim.strangleEnd], [134, anim.slash], [139, anim.slash], [144, anim.slash], [150, anim.death]]) bossAnims.set(t, a);
  // The NPCs beside him: { index, id, from, gone, tileAt(t) }.
  const npcs = [{ index: 1, id: id.boss, from: 0, gone: lastTick + 1, tileAt: () => [37, 29] }];
  let index = 10;
  const sets = [];
  for (let t = 17; t <= 113; t += 8) sets.push([t, t === 97 ? [[35, 30], [40, 20], [45, 30]] : [[40, 30], [35, 25], [45, 25]]]);
  sets.push([134, [[40, 30], [35, 25], [45, 25]]]);
  for (const [rise, anchors] of sets)
    for (const anchor of anchors) {
      const dir = dirOf(anchor), start = [anchor[0] + dir[0] * 2, anchor[1] + dir[1] * 2];
      npcs.push({ index: index++, id: id.tendril, from: rise, gone: rise + 3, tileAt: () => anchor });
      npcs.push({ index: index++, id: id.axe, from: rise + 3, gone: rise + 8, tileAt: (t) => start.map((v, n) => v + dir[n] * axeTravel[t - rise - 3]) });
    }
  // Heads: one at 61 (ranged); a pair at 100 and 101 (magic, then ranged), each its own NPC.
  const heads = [[61, [40, 27], 2521], [100, [39, 24], 2520], [101, [39, 25], 2521]];
  for (const [t, tile] of heads) npcs.push({ index: index++, id: id.head, from: t, gone: t + 3, tileAt: () => tile });
  // Cracks: a dart's on 119 (two tiles, one under the player) and 120; erupting 3 ticks later.
  const cracks = [[119, [[39, 29], [38, 28]]], [120, [[40, 30]]]];
  // The bleed of the cut on 100 (the axe of 35,30 over the player at 37,31): 106, 111 and 116, and 105 for the run on 103.
  const bleeds = [105, 106, 111, 116];

  const lines = [{ t: 0, c: 0, e: "header", format: 6, label: "Vardorvis", revision: 243, recorder: "outside", area: "Vardorvis" }];
  const line = (t, e, fields) => lines.push({ t, c: t * 30, e, ...fields });
  const who = (npc) => ({ k: "npc", i: npc.index, id: npc.id });
  for (const [skill, level] of [["ATTACK", 99], ["STRENGTH", 99], ["DEFENCE", 99], ["RANGED", 99], ["MAGIC", 99], ["HITPOINTS", 99], ["PRAYER", 99], ["AGILITY", 70]])
    line(0, "stat", { skill, xp: 0, level, boosted: skill === "HITPOINTS" || skill === "PRAYER" ? level : level + 19 });
  line(0, "items", { which: "worn", items: [[30777, 1], [24133, 1], [24780, 1], [29607, 1], [30779, 1], [25818, 1], [-1, 0], [30781, 1], [-1, 0], [22981, 1], [31097, 1], [-1, 0], [28316, 1], [22947, 50]] });
  line(0, "items", { which: "inv", items: [[13441, 1], [-1, 0], [3024, 1]] });
  let lost = 0;
  for (let t = 0; t <= lastTick; t++) {
    for (const npc of npcs) {
      if (npc.from === t) line(t, "npc_spawn", { who: who(npc), ...world(npc.tileAt(t)), tile: world(npc.tileAt(t)), o: 0, a: -1 });
      if (npc.gone === t) line(t, "npc_gone", { who: who(npc), dead: false, ...world(npc.tileAt(t - 1)) });
    }
    if (bossAnims.has(t)) line(t, "anim", { who: who(npcs[0]), a: bossAnims.get(t), o: 0, ...world([37, 29]) });
    for (const [tick, tile, projectile] of heads)
      if (tick === t) line(t, "proj", { id: projectile, to: { k: "me" }, start: world(tile), target: world(meAt(t)), startCycle: t * 30 + 15, endCycle: t * 30 + 90 });
    for (const [tick, tiles] of cracks) if (tick === t) for (const tile of tiles) line(t, "gfx", { id: 2510, start: t * 30 + 3, z: 0, ...world(tile) });
    for (const [tick, amount, type] of bossHits) if (tick === t) {
      line(t, "hit", { who: who(npcs[0]), type, amount, mine: true, others: false });
      lost += type === 6 ? -amount : amount;
    }
    if (bleeds.includes(t)) line(t, "hit", { who: { k: "me" }, type: 67, amount: 5, mine: true, others: false });
    const hp = Math.max(0, maxHp - lost);
    line(t, "tick", {
      me: { who: { k: "me" }, ...world(meAt(t)), tile: world(meAt(t)), o: 0, a: -1, hpNow: 90, hpMax: 99, prayNow: 80, prayMax: 99, run: 7000, spec: 500, prayers: t >= 5 ? ["PROTECT_FROM_MELEE", "PIETY"] : [] },
      ui: { tab: 3, spellbook: 3, quickPrayers: 0, style: 1, weaponType: 9, autoRetaliate: false, runOn: true },
      npcs: npcs.filter((npc) => npc.from <= t && t < npc.gone && !(npc.id === id.boss && hp === 0 && t > 150)).map((npc) => ({
        who: who(npc), ...world(npc.tileAt(t)), tile: world(npc.tileAt(t)), o: 0, a: -1, ...(npc.id === id.boss && lost > 0 ? { hp: [Math.ceil((hp / maxHp) * 100), 100] } : {}),
      })),
    });
  }
  return { recording: parseRecording(lines.map((l) => JSON.stringify(l)).join("\n")), meAt, npcs };
}

const { recording, meAt, npcs } = writeFight();
const tilesOf = (t, npcId) => npcs.filter((npc) => npc.id === npcId && npc.from <= t && t < npc.gone).map((npc) => npc.tileAt(t).join(",")).sort();

// Takes over at T and plays `count` ticks with the player walking where the recording has them, unhurt.
function playOn(T, count) {
  const taken = takeOverRecording(recording, T);
  const engine = buildSimulationEngine({ ...taken.config, objTypeLoader, combatSeed: 5 }, { encounterSeed: 7 });
  engine.setMechanicsConfig({ ...engine.mechanicsConfig, infiniteHealth: true });
  const played = [];
  for (let n = 1; n <= count; n++) {
    engine.advanceTick(meAt(T + n));
    played[T + n] = {
      clips: engine.getLastTickEvents().filter((event) => event.type === "inferno_visual").flatMap((event) => event.animations.map((a) => a.actorId.replace(/-\d+$/, "") + " " + a.clipId)),
      damage: engine.damageHistory.filter((hit) => hit.tick === n).map((hit) => hit.source),
      axes: [...engine.worldState.actors.values()].filter((actor) => actor.id.startsWith("vardorvis-axe-")).map((actor) => actor.position.join(",")).sort(),
    };
  }
  return { taken, engine, played };
}
const takeoverAt = (T) => takeOverRecording(recording, T).config.encounterConfig.options.takeover;

{
  // Which version: the one whose hitpoints his health bar follows. Before the first hit on him, the one asked for.
  assert.equal(takeOverRecording(recording, 21).kind, "vardorvis_awakened");
  const postQuest = writeFight({ maxHp: 700 }).recording;
  assert.equal(takeOverRecording(postQuest, 21).kind, "vardorvis");
  assert.equal(takeOverRecording(recording, 5).kind, "vardorvis");
  assert.equal(takeOverRecording(recording, 5, { kind: "vardorvis_awakened" }).kind, "vardorvis_awakened");
}

{
  // On 21: his hitpoints (damage less heals), his tile; his last slash on 19, the next on 24; the set of 17 thrown on
  // 20, its axes one step on; the next set on 25.
  const { config, notes } = takeOverRecording(recording, 21);
  const { takeover } = config.encounterConfig.options;
  assert.deepEqual([takeover.boss.position, takeover.boss.hp], [[37, 29], 1400 - 51]);
  assert.deepEqual([takeover.boss.nextActionTick, takeover.nextAxesTick, takeover.fightStart, takeover.barrierTick], [24 - 21, 25 - 21, 8 - 21, 9 - 21]);
  assert.deepEqual(takeover.axes.map(({ position, step, cut }) => [position.join(","), step, cut]).sort(), tilesOf(21, id.axe).map((tile) => [tile, 1, false]));
  assert.deepEqual(notes, ["rune-pouch-quiver-blowpipe", "timers"]);
  // The player as they were.
  assert.deepEqual(config.startPosition, [39, 29]);
  const { carriedPlayer } = config;
  assert.deepEqual([carriedPlayer.hp, carriedPlayer.prayerState.points, carriedPlayer.specialAttack.energy, carriedPlayer.runEnergy.energy], [90, 80, 50, 7000]);
  assert.deepEqual([carriedPlayer.activePrayer, carriedPlayer.offensivePrayer], ["ProtectMelee", "Piety"]);
  assert.deepEqual([carriedPlayer.stats.attack.current, carriedPlayer.stats.attack.max, carriedPlayer.stats.agility.current], [118, 99, 89]);
  assert.deepEqual([config.equipment.weapon, config.equipment.ring, config.combatSupplies.equippedAmmo, config.combatSupplies.spellbook], [29607, 28316, { id: 22947, quantity: 50 }, "arceuus"]);
  assert.deepEqual(config.inventory.slice(0, 3), [{ id: 13441 }, null, { id: 3024 }]);
}

{
  // From 18: the tendrils of 17 throw on 20 and their axes sweep as the game's did, gone on 25; he slashes on 19
  // and 24; the next set rises on 25.
  const { played } = playOn(18, 8);
  for (let t = 20; t <= 24; t++) assert.deepEqual(played[t].axes, tilesOf(t, id.axe), "the axes on " + t);
  assert.deepEqual(played[25].axes, []);
  assert.deepEqual([19, 24].map((t) => played[t].clips.includes("vardorvis attack")), [true, true]);
  assert.equal(played.findIndex((tick) => tick?.clips.includes("vardorvis-tendril rise")), 25);
}

{
  // The head of 61 gazes on 64; taken over on 62, it does.
  const { taken, played } = playOn(62, 3);
  assert.deepEqual(taken.config.encounterConfig.options.takeover.heads, [{ position: [40, 27], impacts: [{ style: "range", impactTick: 2 }] }]);
  assert.ok(played[64].damage.includes("Vardorvis' head"));
  // A pair is two heads of one projectile each.
  assert.deepEqual(takeoverAt(101).heads.map(({ impacts }) => impacts.map(({ style, impactTick }) => style + " " + impactTick)), [["magic 2"], ["range 3"]]);
}

{
  // The cut of 100 bleeds on 106, 111 and 116, and on 105 for the run on 103. Taken over on 104, the rest is due
  // there, and lands until the next set's axes could cut anew (thrown on 108).
  const { taken, engine, played } = playOn(104, 3);
  const { takeover } = taken.config.encounterConfig.options;
  assert.deepEqual(takeover.bleed, { end: 116 - 104, due: [105, 106, 111, 116].map((t) => t - 104) });
  assert.deepEqual([...engine.encounter.bleed.due], [111 - 104, 116 - 104]);
  assert.deepEqual(played.flatMap((tick, t) => (tick?.damage.includes("Vardorvis' bleed") ? [t] : [])), [105, 106]);
  assert.deepEqual(takeoverAt(101).axes.filter(({ cut }) => cut).map(({ position }) => position.join(",")), ["39,26"]);
}

{
  // The darts of 119 and 120: taken over on the first, the second is due on the next tick; its cracks (one under
  // the player) erupt on 122, and he slashes the tick after the last dart.
  const takeover = takeoverAt(119);
  assert.deepEqual([takeover.darts.left, takeover.darts.index, takeover.darts.tick, takeover.boss.nextActionTick], [1, 1, 1, 1]);
  assert.deepEqual(takeover.cracks, [{ tick: 3, tiles: [[39, 29], [38, 28]] }]);
  assert.equal(takeover.lastDartTick, 0);
  const { played } = playOn(120, 2);
  assert.ok(played[122].damage.includes("Vardorvis' spikes"));
}

{
  // The set due on 121 came as the strangle of 126; he lets go on 131, slashes and raises the next set 3 ticks later.
  assert.deepEqual([takeoverAt(122).strangleDue, takeoverAt(122).nextAxesTick, takeoverAt(122).lastSetWasStrangle], [true, null, true]);
  const after = takeoverAt(132);
  assert.deepEqual([after.boss.nextActionTick, after.nextAxesTick, after.strangles, after.strangleDue], [2, 2, 1, false]);
  // Not taken over while he holds the player, nor once he is dead.
  assert.throws(() => takeOverRecording(recording, 128), { reason: "held" });
  assert.throws(() => takeOverRecording(recording, 152), { reason: "boss-dead" });
}

{
  // The run's set-up keeps the moment (the replay's bootstrap), and a restart starts there again.
  const { engine } = playOn(62, 3);
  assert.deepEqual(engine.getEngineRunConfig().bootstrap.encounterConfig, { takeover: takeoverAt(62) });
  engine.reset();
  assert.equal(engine.worldState.getNpc("vardorvis").vitals.hp, takeoverAt(62).boss.hp);
  assert.deepEqual([...engine.worldState.actors.keys()].filter((key) => key.startsWith("vardorvis-head")).length, 1);
}
console.log("Vardorvis taken over from a recording plays on from its moment");
