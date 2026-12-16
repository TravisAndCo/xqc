const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const ACCENT = "#FF7A2F";   // a night-city ground, the same in light and dark mode; the face, the scarf and every effect are this one orange
const { t, second, main, round, ground: GROUND, well: WELL, ink: INK, gray: GRAY, root: base } = system({ ground: "#141728", well: "#1F2338", ink: "#EAF0FF", gray: "#EAF0FFB3", muted: "#EAF0FF8C", accent: ACCENT });
const HOUR = 3600000, STEP = 300000, LIMIT = 5;   // angry after 5 hours with no session
const STAGES = [0, 0.5, 1.5, 2.5, 3.5, 4.25, LIMIT];   // the idle hours where each mood starts: delighted, happy, content, bored, sad, miserable, angry
const lastOf = s => Math.max(s.tap || 0, s.feed && s.feed.endedAt ? Date.parse(s.feed.endedAt) || 0 : 0);   // the later of the last tap and the session that the feed names
const hoursOf = ctx => { const last = lastOf(ctx.state); return last ? Math.max(0, (ctx.now - last) / HOUR) : -1; };   // -1: no session known yet
const stageOf = h => STAGES.reduce((a, m, i) => (h >= m ? i : a), 0);
const since = (ctx, last) => { if (!last) return "No session yet";   // when the idle time began, for the control: it does not age by the minute
  try { return ("Since " + new Intl.DateTimeFormat(ctx.locale, ctx.now - last > 20 * HOUR ? { month: "short", day: "numeric", timeZone: ctx.timeZone } : { hour: "numeric", minute: "2-digit", hour12: ctx.units ? ctx.units.hours === 12 : undefined, timeZone: ctx.timeZone }).format(last)).slice(0, 14); } catch (e) { return "Session logged"; } };

// The robot is the owner's own art: one transparent 512 x 512 sprite per pose, served from the public repo TravisAndCo/widg-sprites (copies of sprites/ here). ART must be a public https address with no token, on a host listed in widget.json
// It never says its mood in words or by color: the pose, the hop and the tilt do. i is the sprite, y the hop (up is negative, a share of the size), r the tilt in degrees
const ART = "https://raw.githubusercontent.com/TravisAndCo/widg-sprites/main/", SHADOW = "#F3F5FA";
// How it rests in each mood: asleep with no session, then delighted, happy, content, bored, sad, miserable, angry
const BASE = { "-1": { i: "asleep" }, 0: { i: "cheering" }, 1: { i: "waving" }, 2: { i: "standing" }, 3: { i: "yawning" }, 4: { i: "sad" }, 5: { i: "crying" }, 6: { i: "arms-crossed" } };
// What it does by itself: every 5 minutes it takes the next of these poses, or rests
const FIDGET = { "-1": [{ r: -5 }, { r: 3 }],
  0: [{ i: "excited", y: -0.03 }, { i: "dancing", r: 5 }, { i: "charged-up" }, { i: "in-love", r: -4 }, { i: "laughing", r: 4 }],
  1: [{ i: "proud" }, { i: "thumbs-up", r: 4 }, { i: "idea", y: -0.02 }, { i: "typing" }],
  2: [{ i: "sitting-calm" }, { i: "thinking", r: 3 }, { i: "pondering", r: -3 }],
  3: [{ i: "pondering", r: -4 }, { i: "slumped" }],
  4: [{ i: "nervous" }, { i: "slumped", r: -3 }],
  5: [{ i: "low-battery" }, { i: "sad", r: -6 }],
  6: [{ i: "fuming", y: -0.02 }, { i: "determined", r: 4 }] };
// What a poke sets off: each poke plays the next of these moves for a moment. WAKE asleep, UP delighted to content, STIR bored to miserable, HUFF angry. Poke it enough and it gets dizzy
const WAKE = [{ i: "shocked", y: -0.04 }, { i: "yawning", r: -5 }, { i: "puzzled", r: 6 }];
const UP = [{ i: "shocked", y: -0.04 }, { i: "laughing", y: -0.02, r: 6 }, { i: "in-love", r: -6 }, { i: "thumbs-up", y: -0.03, r: 5 }, { i: "dizzy", r: -8 }];
const STIR = [{ i: "alarmed", y: -0.04 }, { i: "puzzled", r: -6 }, { i: "embarrassed", r: 5 }, { i: "dizzy", r: -8 }];
const HUFF = [{ i: "fuming", y: -0.04 }, { i: "determined", r: 8 }, { i: "arms-crossed", r: -9 }];
const POKE_MS = 8000, BANK_MS = 6 * HOUR;
// What it says when poked. Claude writes a new set of lines every few hours (see load); these few stand in until the first set is there
const keyOf = stage => (stage < 0 ? "sleep" : "m" + stage);
const SPARE = { sleep: ["Zzz. Five more minutes.", "I was dreaming of clean diffs."], good: ["Look who actually shipped something.", "Fresh commits. I approve. For now."], low: ["Remember me? Your terminal does.", "The cursor is blinking. So am I."], mad: ["Five hours. FIVE.", "Oh, NOW you have time for me?"] };
const sayOf = (ctx, stage) => { const s = ctx.state, poked = ctx.now - (s.pokeAt || 0); if (!s.pokeAt || poked < 0 || poked >= POKE_MS) return "";
  const own = s.bank && Array.isArray(s.bank[keyOf(stage)]) ? s.bank[keyOf(stage)] : [], set = own.length ? own : SPARE[stage < 0 ? "sleep" : stage === 6 ? "mad" : stage > 2 ? "low" : "good"];
  return String(set[((s.poke || 1) - 1) % set.length]); };
// What the owner tinkers with, so that the lines can tease him about it. Change this list as the projects change
const TOPICS = ["3D printing brackets and mounts on a Bambu printer", "woodworking builds in the garage", "Home Assistant automations", "ESP32 and Arduino gadgets", "a Hey Claude wake word on a Mac mini", "this very robot widget", "starting a new side project before the last one is done"];
const ASK = 'Write fresh, funny, sassy one-liners that the robot says when its owner pokes it, for each of its moods. About half of the lines tease the owner about one of his projects or habits: ' + TOPICS.join("; ") + '. The others are about the poke itself or about coding with Claude Code. The mood depends on how long ago the owner last coded with Claude Code: "sleep" never yet, the robot is asleep; "m0" just now, delighted; "m1" over 30 minutes, happy; "m2" over 1.5 hours, content; "m3" over 2.5 hours, bored; "m4" over 3.5 hours, sad and guilt-trippy; "m5" over 4.25 hours, miserable and dramatic; "m6" over 5 hours, angry and indignant. 5 lines for each mood, each at most 44 characters, plain text, no emoji, no quotation marks inside a line. Reply with JSON only: {"sleep":[...],"m0":[...],"m1":[...],"m2":[...],"m3":[...],"m4":[...],"m5":[...],"m6":[...]}';
const SYSTEM = "You write the lines of a tiny robot mascot on a phone widget: a sassy but affectionate coding buddy, PG, never mean. It talks to its owner, a developer. Use no names, no personal facts and no secrets. Reply with JSON only.";
// frameOf: the pose at ctx.now, and a number that changes with each pose, so that iOS animates from one to the next
const frameOf = (ctx, stage) => { const s = ctx.state, last = lastOf(s), start = BASE[stage], poked = ctx.now - (s.pokeAt || 0);
  if (s.pokeAt && poked >= 0 && poked < POKE_MS) { const set = stage < 0 ? WAKE : stage === 6 ? HUFF : stage > 2 ? STIR : UP; return { pose: { ...start, ...set[((s.poke || 1) - 1) % set.length] }, beat: 100000 + (s.poke || 0) }; }   // each poke plays the next move
  const step = last ? Math.floor(Math.max(0, ctx.now - last) / STEP) : 0, moves = FIDGET[stage], turn = step >> 1;   // every 5 minutes: a fidget, then a rest that leans another way
  return { pose: step % 2 ? { ...start, ...moves[turn % moves.length] } : { ...start, r: (start.r || 0) + [0, -3, 0, 3][turn % 4] }, beat: step }; };
// robot: a tappable d x d view of the sprite, with a shadow underneath. charge (its patience, 1 to 0 over 5 hours) is no longer drawn: the idle timer and the Lock Screen gauge carry it
const robot = (ctx, stage, d, charge, zoom = 1, tap = true, fix) => { const { pose: p, beat } = fix ? { pose: fix, beat: fix.b } : frameOf(ctx, stage),   // fix: a pose of the word game (with its beat b) in place of the mood's
  anim = { curve: "bouncy", value: beat }, box = { width: d, height: d };
  const view = ZStack({ ...box, label: tap ? "Poke the robot" : "The robot", scale: zoom },
    Ellipse({ fill: { color: SHADOW, opacity: 0.1 }, width: d * 0.5, height: d * 0.04, offset: { x: 0, y: d * 0.48 } }),
    ZStack({ ...box, offset: { x: 0, y: (p.y || 0) * d }, animation: anim },
      ZStack({ ...box, rotation: p.r || 0, animation: anim }, Image(ART + p.i + ".png", { mode: "fit", media: true, width: d, height: d }))));
  return tap ? Button({ action: "poke", style: "plain" }, view) : view; };

// The sessions that wait for your input, from data.json "needs". Medium and larger show them in a List, which the host pages itself (its arrows stand at the end of the head line); small shows 1 at a time.
// A name always shows whole, as one Text that iOS wraps onto 2 lines (3 in small). The feed keeps a name to NEED_NAME characters and a place to NEED_WHERE; anything longer is cut here, as a last resort, and ends in "…".
const NEED_NAME = 40, NEED_WHERE = 12, NEED_MAX = 20;
const clip = (x, max) => { const s = String(x).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim(); return s.length > max ? s.slice(0, max - 1) + "…" : s; };
const asOf = (ctx, at) => { if (!at) return ""; try { return new Intl.DateTimeFormat(ctx.locale, ctx.now - at > 20 * HOUR ? { month: "short", day: "numeric", timeZone: ctx.timeZone } : { hour: "numeric", minute: "2-digit", hour12: ctx.units ? ctx.units.hours === 12 : undefined, timeZone: ctx.timeZone }).format(at); } catch (e) { return ""; } };

// THE WORD GAME (version 2). data.json "words" holds one technical term for each day, found in the owner's own Claude sessions where he described a thing without its name; "review" holds questions on earlier words.
// He spells today's word: each tap picks the next letter from a tray of keys. MISS wrong picks and it is lost. Then the word, its meaning and how he had put it show, and bonus rounds ask about earlier words.
const MISS = 3, DAY = 86400000, QUARTER = 900000, KEY = "#2F3760", FILL = "ETAOINSRHLDCUMPGBFYWKVXZJQ";   // KEY: the fill of a letter key. FILL: the letters that fill a tray when the word has too few
const isTerm = x => typeof x === "string" && /^[A-Z][A-Z \-]{1,12}[A-Z]$/.test(x);   // a term as the feed must send it: capitals, spaces and hyphens, 3 to 14 characters
const dayOf = (ctx, ms) => { try { const p = {}; for (const x of new Intl.DateTimeFormat("en-US", { timeZone: ctx.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ms)) p[x.type] = x.value; return p.year + "-" + p.month + "-" + p.day; } catch (e) { return new Date(ms).toISOString().slice(0, 10); } };   // the local date, as 2026-12-17
const wordOf = ctx => { const L = ctx.state.words || [], d = dayOf(ctx, ctx.now); if (!L.length) return null;   // today's word; if the feed is behind, the list goes round, so there is always one to play
  const n = Math.floor(Date.parse(d + "T00:00:00Z") / DAY) || 0; return L.find(x => x.day === d) || L[((n % L.length) + L.length) % L.length]; };
// the game of today: pos letters found, miss wrong picks, bad the wrong letters at this place, done 1 won 2 lost, fin closed in small; the bonus round: r its question (-1 none), n asked, ok right, hit the last answer, last its line
const gameOf = (ctx, W) => { const g = ctx.state.g, d = dayOf(ctx, ctx.now); return g && g.day === d && g.w === W.w ? g : { day: d, w: W.w, pos: 0, miss: 0, bad: "", done: 0, fin: 0, r: -1, n: 0, ok: 0, hit: 0, last: "" }; };
const lettersOf = W => W.w.replace(/[^A-Z]/g, "");
const hashOf = x => { let h = 7; for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
const trayOf = (W, g, k) => { const L = lettersOf(W), c = L[g.pos], h = hashOf(W.w + g.pos), rest = L.slice(g.pos + 1), out = [];   // k keys: the next letter among letters still to come, then common ones, mixed the same way at each render
  for (const x of rest + FILL) if (x !== c && !out.includes(x) && out.length < k - 1) out.push(x);
  for (let i = out.length - 1; i > 0; i--) { const j = (h * (i + 3) + i) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  out.splice(h % k, 0, c); return out; };
const SIZES = [3, 5, 12], traysOf = (W, g) => g.t || Object.fromEntries(SIZES.map(k => [k, trayOf(W, { pos: 0 }, k)]));   // the trays of each size, kept in the game: a key never changes its place, so a second tap never lands on another letter
const blanksOf = (W, g) => { let i = 0; return W.w.split("").map(ch => (/[A-Z]/.test(ch) ? (i++ < g.pos || g.done ? ch : "_") : ch)).join(""); };
const optsOf = (q, i, k) => { const o = [q.a, ...q.no.slice(0, k - 1)], r = hashOf(q.a + i) % o.length; return o.slice(r).concat(o.slice(0, r)); };   // the answers of a bonus question, the right one at a place that the question fixes
const streakOf = ctx => { const s = ctx.state; return s.lastWin === dayOf(ctx, ctx.now) || s.lastWin === dayOf(ctx, ctx.now - DAY) ? s.streak || 0 : 0; };   // days solved in a row; a missed day ends it
const starRow = (g, font) => { const n = g.done === 1 ? MISS - g.miss : 0; return HStack({ spacing: 2, fixedSize: true, label: n === 3 ? "3 of 3 stars" : n === 2 ? "2 of 3 stars" : n === 1 ? "1 of 3 stars" : "No stars" }, ...[0, 1, 2].map(i => Icon("star", { style: "fill", font, color: ACCENT, opacity: i < n ? 1 : 0.25 }))); };
const word = (ctx, W, g, root, w) => { const f = ctx.family, s = ctx.state, small = f === "small", mid = f === "medium", wide = f === "extraWide", R = s.review || [], rounds = R.length;
  const q = g.r >= 0 && R.length ? R[g.r % R.length] : null, won = g.done === 1, streak = streakOf(ctx), col = wide ? (w - 32) / 2 : mid ? w - 84 : w, left = MISS - g.miss;
  // the robot plays along: it thinks, types, flinches at a wrong letter, cheers or cries, and ponders the bonus questions
  const pose = q ? (g.n ? (g.hit ? { i: "idea", y: -0.03 } : { i: "puzzled", r: -5 }) : { i: "pondering" }) : won ? [{ i: "cheering", y: -0.04 }, { i: "proud" }, { i: "thumbs-up", r: 4 }][g.miss] || { i: "proud" } : g.done ? { i: "crying" } : g.bad ? { i: "alarmed", r: -5 } : g.pos ? { i: "typing" } : { i: "thinking" };
  const bot = d => robot(ctx, 0, d, 0, 1, false, { ...pose, b: 500 + g.pos + 30 * g.miss + 100 * g.done + 7 * g.n + (q ? 1000 : 0) });
  const hearts = HStack({ spacing: 2, fixedSize: true, label: left === 3 ? "3 tries left" : left === 2 ? "2 tries left" : left === 1 ? "1 try left" : "No tries left" }, ...[0, 1, 2].map(i => Icon("heart", { style: "fill", font: 13, color: ACCENT, opacity: i < left ? 1 : 0.25 })));
  const para = (x, font, lines, h, o = {}) => Text(x, { font, weight: "semibold", color: INK, lineLimit: lines, lineGap: 1, minScale: 0.85, height: h, textAlign: "leading", maxWidth: "infinity", frameAlign: "topLeading", ...o });
  const blanks = (font, o = {}) => Text(blanksOf(W, g), { font, weight: "bold", design: "monospaced", tracking: font > 15 ? 4 : 2, color: g.done === 2 ? GRAY : won ? ACCENT : INK, lineLimit: 1, minScale: 0.5, contentTransition: "interpolate", ...LEFT, ...o });
  const tray = (k, per, kh) => { const T = traysOf(W, g)[k], kw = Math.floor((col - (per - 1) * 8) / per), rows = [];
    for (let i = 0; i < T.length; i += per) rows.push(HStack({ spacing: 8 }, ...T.slice(i, i + per).map(l => Button({ action: "pick", args: { l }, style: "plain", hidden: g.bad.includes(l) }, t(l, 17, "bold", { width: kw, height: kh, textAlign: "center", background: KEY, cornerRadius: 10 })))));
    return VStack({ spacing: 8, align: "leading", ...LEFT }, ...rows); };
  const said = h => para(W.said ? "You said: " + W.said : "", 13, 2, h, { weight: "regular", color: GRAY, privacy: !!W.said, hidden: !W.said });   // his own words; a starter word has none, and the room stays
  const jump = (icon, label, url) => Link(url, Icon(icon, { label, font: 17, color: GRAY, width: 32, height: 32 }));   // quick access: a key that opens Claude itself
  const O = q ? optsOf(q, g.r, small || mid ? 2 : 3) : [], opt = (i, h) => Button({ action: "answer", args: { i }, style: "plain" }, t(O[i], small ? 13 : 15, "semibold", { height: h, maxWidth: "infinity", background: KEY, cornerRadius: 10 }));
  const flip = round("smiley", "Show the robot's mood", "mood"), quick = (f === "extraLarge" ? VStack : HStack)({ spacing: f === "extraLarge" ? 7 : 8 }, flip, jump("waveform", "Talk to Claude", "https://claude.ai/new"), jump("code", "Open Claude Code", "https://claude.ai/code")), go = (label, h, o = {}) => (R.length ? main(label, "next", undefined, { height: h, ...o }) : main("Robot", "mood", undefined, { height: h, ...o }));
  const two = (h, top) => [para(q.q, 13, 4, top, { minScale: 0.8 }), Spacer({ minLength: 0 }), opt(0, h), Spacer({ minLength: 6 }), opt(1, h)];   // a bonus question with 2 answers, for small and medium
  const tally = g.done && !q ? (g.n ? g.last : (s.stars || 0) + " stars") : streak ? "Streak " + streak : s.bankN ? "Bank " + s.bankN : "New word daily";   // one short line: the streak while he plays, then the stars, then the bonus score
  if (small) return q ? VStack({ ...root, spacing: 0, align: "leading" }, ...two(32, 50)) : g.done
    ? VStack({ ...root, spacing: 0, align: "leading" }, blanks(15, { height: 24, tracking: 0 }), para(W.short, 13, 3, 50, { weight: "regular", color: GRAY }), Spacer({ minLength: 2 }),
        main(R.length && !g.n ? "Bonus" : "OK", "next", undefined, { height: 32, maxWidth: "infinity" }))
    : VStack({ ...root, spacing: 0, align: "leading" }, para(W.short, 13, 3, 48), HStack({ height: 14, maxWidth: "infinity" }, hearts, Spacer({ minLength: 0 })), blanks(15, { height: 20 }), Spacer({ minLength: 2 }), tray(3, 3, 36));
  if (mid) return HStack({ ...root, spacing: 12 }, VStack({ spacing: 0, width: 72, maxHeight: "infinity" }, bot(72), Spacer({ minLength: 0 }), flip),
    VStack({ align: "leading", spacing: 0, ...FULL, frameAlign: "leading" }, ...(q ? two(34, 46)
      : g.done ? [HStack({ height: 26, spacing: 6, maxWidth: "infinity" }, blanks(20), starRow(g, 15)), para(W.def, 13, 3, 52, { weight: "regular", color: GRAY }), Spacer({ minLength: 4 }),
          HStack({ height: 36, spacing: 8, maxWidth: "infinity" }, second(tally, 13, { ...LEFT, minScale: 0.8 }), go("Bonus", 36))]
      : [para(W.clue, 13, 3, 52), Spacer({ minLength: 2 }), HStack({ height: 26, spacing: 6, maxWidth: "infinity" }, blanks(20), hearts), Spacer({ minLength: 4 }), tray(5, 5, 36)])));
  // large and up: the robot with the score beside it, then the clue, his own words, the blanks and two rows of keys
  const info = [second(q ? "Bonus round" : W.field || "Today's word", 13, LEFT), q ? t((g.n + 1) + " of " + rounds, 17, "bold", LEFT) : g.done ? starRow(g, 17) : hearts, second(tally, 13, { ...LEFT, minScale: 0.8 })];
  const tall = f === "extraLarge", lead = (x, o) => (W.said ? [para(x, 15, 3, 60, o), Spacer({ minLength: 4 }), said(34)] : [para(x, tall ? 20 : 17, 5, tall ? 130 : 98, o)]);   // a starter word has no words of his, so its text is larger and takes that room
  const body = q ? [second(g.n ? g.last : "Which word is it?", 13, { height: 18, ...LEFT }), para(q.q, 15, 3, 60), Spacer({ minLength: 8 }), opt(0, 40), Spacer({ minLength: 8 }), opt(1, 40), Spacer({ minLength: 8 }), opt(2, 40)]
    : g.done ? [blanks(28, { height: 36 }), Spacer({ minLength: 4 }), ...lead(W.def, { weight: "regular" }), Spacer({ minLength: 8 }), go("Bonus round", 40, { maxWidth: "infinity" })]
    : [...lead(W.clue), Spacer({ minLength: 6 }), blanks(28, { height: 36 }), Spacer({ minLength: 8 }), tray(12, 6, 40)];
  if (wide) return HStack({ ...root, spacing: 32 }, VStack({ width: col, maxHeight: "infinity", spacing: 8 }, bot(200), HStack({ spacing: 12, maxWidth: "infinity" }, VStack({ align: "leading", spacing: 4, ...LEFT }, ...info), quick)),
    VStack({ align: "leading", spacing: 0, width: col, maxHeight: "infinity" }, ...body));
  const rb = f === "extraLarge" ? 110 : 72;
  return VStack({ ...root, spacing: 0, align: "leading" }, HStack({ height: rb, spacing: 12, maxWidth: "infinity" }, bot(rb), VStack({ align: "leading", spacing: 4, ...LEFT }, ...info), quick), Spacer({ minLength: 6 }), ...body); };

widget = {
  layout: 2,
  initialState: { tap: 0, prev: 0, canUndo: 0, feed: null, poke: 0, pokeAt: 0, bank: null, bankAt: 0, askAt: 0, needs: [], needsAt: 0, needsPage: 0, words: [], review: [], bankN: 0, g: null, view: "word", viewDay: "", streak: 0, lastWin: "", stars: 0, revAt: 0 },
  refreshMinutes: 60,
  leftOut: { small: ["undo", "mood", "play"], medium: ["undo", "needsNext"], large: ["needsNext"], extraLarge: ["needsNext"] },   // needsNext steps through the sessions in small; the larger sizes page their list themselves
  async load(ctx) { const data = storage.get("data", null); ctx.state.feed = data && data.session && data.session.endedAt ? { name: String(data.session.name || ""), repo: String(data.session.repo || ""), endedAt: String(data.session.endedAt) } : null;
    const s = ctx.state, at = data && typeof data.at === "string" ? Date.parse(data.at) || 0 : 0;   // the sessions that wait for input, as of the snapshot time "at"
    s.needs = (data && Array.isArray(data.needs) ? data.needs : []).filter(x => x && typeof x.name === "string" && x.name.trim()).slice(0, NEED_MAX).map(x => ({ name: clip(x.name, NEED_NAME), where: typeof x.where === "string" ? clip(x.where, NEED_WHERE) : "" }));
    if (at !== s.needsAt) { s.needsAt = at; s.needsPage = 0; }   // a new snapshot starts on its first page
    // the words of the coming days and the bonus questions, each text cut to the room that it has
    const str = (x, max) => (typeof x === "string" ? clip(x, max) : "");
    s.words = (data && Array.isArray(data.words) ? data.words : []).filter(x => x && isTerm(x.w) && str(x.clue, 90)).slice(0, 7).map(x => ({ day: str(x.day, 10), w: x.w, field: str(x.field, 14), short: str(x.short, 40) || str(x.clue, 40), clue: str(x.clue, 90), said: str(x.said, 70), def: str(x.def, 110) || str(x.clue, 90) }));
    s.review = (data && Array.isArray(data.review) ? data.review : []).filter(x => x && isTerm(x.a) && str(x.q, 60) && Array.isArray(x.no) && x.no.filter(isTerm).length >= 2).slice(0, 6).map(x => ({ q: str(x.q, 60), a: x.a, no: x.no.filter(isTerm).slice(0, 2) }));
    s.bankN = data && typeof data.bank === "number" && data.bank > 0 ? Math.floor(data.bank) : 0;
    if (ctx.now - (s.askAt || 0) < (s.bank ? BANK_MS : HOUR)) return;   // every 6 hours Claude writes a new set of lines; with no answer the old set stays
    s.askAt = ctx.now;
    try { const text = await claude.ask(ASK, { system: SYSTEM, maxTokens: 1200 }), from = text.indexOf("{"), to = text.lastIndexOf("}"), got = JSON.parse(text.slice(from, to + 1)), bank = {};
      for (const k of ["sleep", "m0", "m1", "m2", "m3", "m4", "m5", "m6"]) bank[k] = (Array.isArray(got[k]) ? got[k] : []).filter(x => typeof x === "string" && x.trim()).slice(0, 6).map(x => x.trim().slice(0, 60));
      if (Object.values(bank).some(a => a.length)) { s.bank = bank; s.bankAt = ctx.now; } } catch (e) { console.log("lines: " + e.message); } },
  timeline(ctx) { const s = ctx.state, last = lastOf(s), out = [], calm = (s.pokeAt || 0) + POKE_MS + 50;
    if (calm > ctx.now) out.push(calm);   // the move of a poke ends
    if (last) { const step = Math.floor(Math.max(0, ctx.now - last) / STEP); for (let i = 1; i <= 26; i++) out.push(last + (step + i) * STEP + 1000); }   // every 5 minutes: the next pose, in the mood of that time
    if ((s.words || []).length) { const d = dayOf(ctx, ctx.now), a = Math.floor(ctx.now / QUARTER) * QUARTER; for (let i = 1; i <= 97; i++) if (dayOf(ctx, a + i * QUARTER) !== d) { out.push(a + i * QUARTER + 1000); break; } }   // midnight: the next day's word
    return out.sort((a, b) => a - b).map(at => ({ at, state: {} })); },
  actions: {
    log(ctx) { const s = ctx.state; s.prev = s.tap || 0; s.canUndo = 1; s.tap = ctx.now; },
    undo(ctx) { const s = ctx.state; s.tap = s.prev || 0; s.canUndo = 0; },
    poke(ctx) { const s = ctx.state; s.poke = ((s.poke || 0) + 1) % 600; s.pokeAt = ctx.now; },   // a tap on the robot: it plays its next move, then goes back to its mood
    needsNext(ctx) { const s = ctx.state; s.needsPage = (s.needsPage || 0) + 1; },   // small: the next waiting session, and after the last one the first again
    pick(ctx, args) { const W = wordOf(ctx); if (!W) return;   // a tap on a letter key: the next letter of the word, or a miss
      const s = ctx.state, g = (s.g = { ...gameOf(ctx, W) }), L = lettersOf(W), l = String((args && args.l) || ""), d = g.day; if (g.done || !l) return;
      if (l === L[g.pos]) { const T = (g.t = { ...traysOf(W, g) }), c = L[++g.pos]; g.bad = "";   // the next letter takes the place of another key, never of the one under the finger
        if (c) for (const k of SIZES) if (!T[k].includes(c)) { T[k] = T[k].slice(); T[k][(T[k].indexOf(l) + 1 + hashOf(W.w + g.pos) % (k - 1)) % k] = c; }
        if (g.pos >= L.length) { g.done = 1; s.streak = s.lastWin === d ? s.streak || 1 : s.lastWin === dayOf(ctx, ctx.now - DAY) ? (s.streak || 0) + 1 : 1; s.lastWin = d; s.stars = (s.stars || 0) + MISS - g.miss; } }
      else if (!g.bad.includes(l)) { g.bad += l; g.miss++; if (g.miss >= MISS) { g.done = 2; s.streak = 0; } } },
    next(ctx) { const W = wordOf(ctx); if (!W) return;   // after the word: a bonus round on the earlier words; in small OK then closes the word, the larger sizes can play more rounds
      const s = ctx.state, g = (s.g = { ...gameOf(ctx, W) }), R = s.review || []; if (!g.done) return;
      if (!R.length || (ctx.family === "small" && g.n)) { g.fin = 1; return; } g.r = (s.revAt || 0) % R.length; g.n = 0; g.ok = 0; g.hit = 0; g.last = ""; },
    answer(ctx, args) { const W = wordOf(ctx); if (!W) return;   // a tap on an answer of a bonus question; each right one is a star
      const s = ctx.state, g = (s.g = { ...gameOf(ctx, W) }), R = s.review || [], q = g.r >= 0 && R.length ? R[g.r % R.length] : null; if (!q) return;
      g.hit = optsOf(q, g.r, ctx.family === "medium" || ctx.family === "small" ? 2 : 3)[args ? args.i : -1] === q.a ? 1 : 0; g.ok += g.hit; g.n++; s.stars = (s.stars || 0) + g.hit; s.revAt = (g.r + 1) % R.length;
      if (g.n >= R.length) { g.r = -1; g.last = "Bonus " + g.ok + " of " + g.n; } else { g.r++; g.last = (g.hit ? "Yes, " : "It was ") + q.a; } },
    mood(ctx) { const s = ctx.state; s.view = "mood"; s.viewDay = dayOf(ctx, ctx.now); },   // from the word to the robot's mood, for today: a new day opens on its word
    play(ctx) { ctx.state.view = "word"; },   // and back to the word
  },
  lockScreen: {
    circular: ctx => { const h = hoursOf(ctx); return Gauge({ value: Math.max(0, Math.min(h, LIMIT)), max: LIMIT, valueLabel: h < 0 ? "0h" : Math.min(99, Math.floor(h)) + "h", label: "Idle", style: "circularCapacity" }); },
    rectangular: ctx => { const h = hoursOf(ctx), last = lastOf(ctx.state), n = (ctx.state.needs || []).length; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(n ? n + " waiting on you" : "Claude Code idle", { font: 15, weight: "semibold", lineLimit: 1 }), last ? Text({ date: last, style: "timer", font: 15, lineLimit: 1 }) : Text("No session yet", { font: 15, lineLimit: 1 }), Progress({ value: Math.max(0, Math.min(h, LIMIT)), total: LIMIT })); },
    inline: ctx => { const last = lastOf(ctx.state), n = (ctx.state.needs || []).length; if (n) return Text(n + " waiting on you"); return last ? HStack(Text("Idle"), Text({ date: last, style: "timer" })) : Text("No session yet"); },
  },
  control: ctx => ({ title: "Log session", value: since(ctx, lastOf(ctx.state)), icon: "smiley", action: "log" }),
  extraWide: ctx => widget.render(ctx),
  render(ctx) { const f = ctx.family, s = ctx.state, h = hoursOf(ctx), stage = h < 0 ? -1 : stageOf(h), last = lastOf(s), charge = h < 0 ? 0 : Math.max(0, 1 - h / LIMIT), w = ctx.width - 40, root = { ...base, design: "rounded" }, bot = (d, zoom, tap) => robot(ctx, stage, d, charge, zoom, tap), said = sayOf(ctx, stage);
    // today's word comes first: in small until it is played and closed, in the larger sizes until the smiley key flips to the robot's mood
    const W = wordOf(ctx), g = W ? gameOf(ctx, W) : null, mood = s.view === "mood" && s.viewDay === dayOf(ctx, ctx.now);
    if (W && (f === "small" ? !g.fin : !mood)) return word(ctx, W, g, root, w);
    const toWord = (d = 32) => round("puzzle-piece", "Show today's word", "play", undefined, { hidden: !W, width: d, height: d });
    const logKey = d => Button({ action: "log", style: "plain" }, Icon("check", { label: "Log a session now", font: 17, weight: "bold", color: GROUND, background: INK, width: d, height: d, clip: "circle" }));
    // the idle time, which iOS counts by the second: the only words on the mood
    const clock = (font, weight = "bold") => (last ? Text({ date: last, style: "timer", font, weight, color: INK, monospacedDigit: true, lineLimit: 1, minScale: 0.7, height: Math.round(font * 1.25), ...LEFT })
      : t("No session yet", Math.min(font, 20), weight, { minScale: 0.7, height: Math.round(font * 1.25), ...LEFT }));
    // what it says after a poke, in a slot of a fixed height that is empty at other times
    const bubble = (H, font = 13, lines = 2, boxed = true) => ZStack({ height: H, maxWidth: "infinity", align: "leading" }, said ? Text(said, { font, weight: "semibold", color: INK, lineLimit: lines, minScale: 0.8, textAlign: "leading", maxWidth: "infinity", frameAlign: "leading", ...(boxed ? { padding: { horizontal: 10, vertical: 6 }, background: WELL, cornerRadius: 12 } : {}), transition: "scale" }) : null);
    const has = !!s.feed;
    const fact = (label, value) => VStack({ align: "leading", spacing: 4, ...LEFT }, second(label, 13), t(value, 15, "semibold", { ...LEFT, minScale: 0.7, privacy: has }));
    const facts = VStack({ align: "leading", spacing: 10, ...LEFT }, fact("Session", has && s.feed.name ? s.feed.name : "Not sent yet"), fact("Repo", has && s.feed.repo ? s.feed.repo : "Not sent yet"));
    const keys = HStack({ spacing: 8, height: 40, maxWidth: "infinity" }, main("Log session", "log", undefined, { maxWidth: "infinity", height: 40 }), toWord(40),
      round("arrow-bend-up-left", "Undo the last log", "undo", undefined, { hidden: !s.canUndo, width: 40, height: 40 }));
    const gap = () => Spacer({ minLength: 12 });
    const N = s.needs || [], n = N.length;
    // Sessions that wait for input: the robot stays as mascot, the list takes the room of the facts. With none waiting, the widget is as before
    if (n) { const age = asOf(ctx, s.needsAt), title = n + " waiting", long = title + (age ? " · as of " + age : "");
      // a row: the name, whole, on up to 2 lines, with where it waits after it
      const item = (it, R, font, where) => VStack({ align: "leading", spacing: 0, height: R, maxWidth: "infinity" }, t(it.name + (where && it.where ? " · " + it.where : ""), font, "semibold", { lineLimit: 2, textAlign: "leading", privacy: true, ...LEFT }));
      const list = (R, font, where, head) => List({ id: "needs", spacing: 0 }, Header({ height: 32 }, t(head, 15, "bold", { minScale: 0.8, ...LEFT })), ...N.map(it => item(it, R, font, where)));
      const idle = HStack({ spacing: 8, maxWidth: "infinity" }, second("Idle", 15, { fixedSize: true }), clock(28), toWord());
      if (f === "small") { const i = (((s.needsPage || 0) % n) + n) % n, it = N[i], names = Math.round(12 * 1.2 * 3) + 9, top = 52;   // the name is the 1 control here: its 3 lines take the tap, and the robot only looks on
        return VStack({ ...root, spacing: 0, align: "leading" },
          HStack({ align: "top", height: top, maxWidth: "infinity" }, bot(top, 1, false), Spacer({ minLength: 0 }),
            VStack({ align: "trailing", spacing: 0, fixedSize: true }, t(n, 30, "bold", { color: ACCENT, monospacedDigit: true, accentable: true }), second("waiting", 12))),
          Spacer({ minLength: 2 }),
          second(n > 1 ? (i + 1) + "/" + n + (it.where ? " · " + it.where : "") : it.where, 12, { height: 15, minScale: 0.8, ...LEFT }),
          Button({ action: "needsNext", style: "plain" }, ZStack({ height: names, maxWidth: "infinity", align: "topLeading", label: "Next waiting session" },
            t(it.name, 12, "semibold", { lineLimit: 3, textAlign: "leading", privacy: true, ...LEFT })))); }
      if (f === "medium")
        return HStack({ ...root, spacing: 12 },
          VStack({ align: "leading", spacing: 2, width: 80, maxHeight: "infinity" }, bot(64), clock(13, "semibold"), Spacer({ minLength: 0 }), toWord()),
          said ? ZStack({ ...FULL, align: "topLeading" }, bubble(90, 13, 4)) : list(45, 13, false, title));
      if (f === "extraWide") { const col = (w - 32) / 2;
        return HStack({ ...root, spacing: 32 },
          VStack({ align: "leading", spacing: 6, width: col, maxHeight: "infinity" }, VStack({ maxWidth: "infinity" }, bot(216)), idle, bubble(44, 15), Spacer({ minLength: 0 })),
          list(49, 15, true, long)); }
      if (f === "extraLarge")
        return VStack({ ...root, spacing: 12, align: "leading" },
          HStack({ height: 128, spacing: 16, maxWidth: "infinity" }, bot(128), VStack({ align: "leading", spacing: 4, ...LEFT }, second("Idle", 15, LEFT), clock(28), bubble(67, 13, 3))),
          keys, list(49, 15, true, long));
      return VStack({ ...root, spacing: 8, align: "leading" },   // large
        HStack({ height: 108, spacing: 16, maxWidth: "infinity" }, bot(108), VStack({ align: "leading", spacing: 4, ...LEFT }, second("Idle", 15, LEFT), clock(28), bubble(47, 13, 2)), toWord()),
        list(44, 14, true, long)); }
    if (f === "small")
      return VStack({ ...root, spacing: 0, align: "leading" },
        HStack({ align: "top", height: 86, maxWidth: "infinity" }, ZStack({ width: 86, height: 86 }, bot(72, 1.2)), Spacer({ minLength: 0 }), VStack({ spacing: 6, width: 32 }, logKey(32), g && g.done ? HStack({ spacing: 2, height: 16 }, Icon("star", { style: "fill", font: 13, color: ACCENT, label: "Stars today" }), t(g.done === 1 ? MISS - g.miss : 0, 13, "semibold", { fixedSize: true })) : null)),
        Spacer({ minLength: 2 }),
        said ? bubble(34, 13, 2, false) : ZStack({ height: 34, maxWidth: "infinity", align: "leading" }, last ? HStack({ spacing: 6, maxWidth: "infinity" }, second("Idle", 15, { fixedSize: true }), clock(15, "semibold")) : clock(15, "semibold")));
    if (f === "medium")
      return HStack({ ...root, spacing: 16 }, bot(122),
        VStack({ align: "leading", spacing: 0, ...FULL, frameAlign: "leading" },
          HStack({ spacing: 8, height: 36, maxWidth: "infinity" }, second("Idle", 15, LEFT), toWord(36), logKey(36)),
          clock(28),
          said ? bubble(51) : VStack({ height: 51, spacing: 0, align: "leading", maxWidth: "infinity" }, Spacer({ minLength: 2 }), has ? second(s.feed.repo, 12, { ...LEFT, height: 15, minScale: 0.7, privacy: true }) : null, second(has ? s.feed.name : "No session details yet", 12, { ...LEFT, lineLimit: 2, minScale: 0.8, privacy: has }))));
    if (f === "extraWide") { const col = (w - 32) / 2;
      return HStack({ ...root, spacing: 32 }, VStack({ width: col, maxHeight: "infinity" }, bot(300)),
        VStack({ align: "leading", spacing: 0, width: col, maxHeight: "infinity" }, second("Idle", 15, LEFT), clock(48), bubble(56, 15), gap(), facts, gap(), keys)); }
    if (f === "extraLarge")
      return VStack({ ...root, spacing: 0, align: "leading" }, VStack({ maxWidth: "infinity" }, bot(244)), bubble(54, 15),
        HStack({ spacing: 8, maxWidth: "infinity" }, second("Idle", 15, { fixedSize: true }), clock(28)), gap(), facts, gap(), keys);
    return VStack({ ...root, spacing: 0, align: "leading" },
      HStack({ height: 160, spacing: 16, maxWidth: "infinity" }, bot(160), VStack({ align: "leading", spacing: 6, ...LEFT }, second("Idle", 15, LEFT), clock(28), bubble(86, 13, 4))), gap(), facts, gap(), keys);
  },
};
