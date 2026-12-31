/**
 * Katalog suara: rekaman di `public/audio`, efek yang bisa dipasang di timeline, derap kuda, dan musik prosedural.
 * Rekaman baru: taruh filenya di `public/audio`, daftarkan di RECORDINGS dengan raknya (test-sound.ts mengecek keduanya cocok).
 * Efek baru: tambah di SOUNDS. Yang tidak punya `play` disintesis di synth.ts.
 */
import { mediaUrl } from '../studio/media';

/** Rak di menu Audio, urut seperti ini. */
export const SHELVES = ['Music', 'Ambience', 'Comedy', 'People', 'Animals', 'Objects'] as const;
export interface Recording {
  /** Di bawah `public/audio/`. */
  file: string;
  shelf: (typeof SHELVES)[number];
  name: string;
  about: string;
  /** Panjang file, detik. */
  sec: number;
  /** Sumber dan syarat pakai, bila tercatat. */
  license?: string;
}

const MACLEOD = 'Kevin MacLeod (incompetech.com), CC BY 4.0: credit him in the video description.';
/** Dibuat di ElevenLabs untuk film Jack & Benny, disimpan supaya film lain bisa memakainya. */
const ELEVEN = 'Generated with ElevenLabs on a paid plan.';

export const RECORDINGS = {
  revolver: { shelf: 'Objects', file: 'sfx/revolver_357_shot.mp3', name: 'Revolver Shot', about: '.357 Magnum up close.', sec: 3 },
  rifle: { shelf: 'Objects', file: 'sfx/rifle_shot_echo.mp3', name: 'Rifle Shot', about: 'Echoes through the valley.', sec: 1.2 },
  gun_cock: { shelf: 'Objects', file: 'sfx/pistol_cock_hammer.mp3', name: 'Revolver Cock', about: 'The hammer is pulled back.', sec: 0.3 },
  door_slam: { shelf: 'Objects', file: 'sfx/door_slam_wood.mp3', name: 'Wooden Door Slam', about: 'One slam with room echo.', sec: 4.3 },
  barn_door: { shelf: 'Objects', file: 'sfx/wooden_barn_door.mp3', name: 'Barn Door', about: 'A heavy wooden door slides and creaks.', sec: 36.6 },
  neigh_long: { shelf: 'Animals', file: 'sfx/horse_neigh_2.mp3', name: 'Long Whinny', about: 'A restless horse.', sec: 8.7 },
  neigh: { shelf: 'Animals', file: 'sfx/horse_neigh_3.mp3', name: 'Whinny', about: 'A single whinny.', sec: 3.1 },
  snort: { shelf: 'Animals', file: 'sfx/horse_snort.mp3', name: 'Horse Snort', about: 'A single snort.', sec: 0.7 },
  hoof_walk: { shelf: 'Animals', file: 'sfx/horse_walk_path.mp3', name: 'Horse Walking', about: 'Steps on a trail, loops well.', sec: 47.1 },
  hoof_trot: { shelf: 'Animals', file: 'sfx/horse_trot.mp3', name: 'Horse Trotting', about: 'Medium hoofbeats, loops well.', sec: 13.9 },
  hoof_gallop: { shelf: 'Animals', file: 'sfx/horse_gallop_dirt.mp3', name: 'Horse Galloping', about: 'Fast hoofbeats on dirt, loops well.', sec: 13 },
  steps_gravel: { shelf: 'People', file: 'sfx/footsteps_gravel.mp3', name: 'Footsteps on Gravel', about: 'A person walking.', sec: 91.8 },
  run_grass: { shelf: 'People', file: 'sfx/running_tall_grass.mp3', name: 'Running on Grass', about: 'A person running through tall grass.', sec: 19.9 },
  wind_grass: { shelf: 'Ambience', file: 'sfx/wind_tall_grass.mp3', name: 'Prairie Wind', about: 'Wind over tall grass.', sec: 85.2 },
  crickets: { shelf: 'Ambience', file: 'sfx/countryside_night_crickets.mp3', name: 'Countryside Night', about: 'Crickets.', sec: 299.2 },
  crowd: { shelf: 'Ambience', file: 'sfx/crowd_small_restaurant.mp3', name: 'Restaurant Crowd', about: 'People talking in a small room.', sec: 164.1, license: 'BigSoundBank.com, CC0.' },
  cowboy_sting: { shelf: 'Music', file: 'music/cowboy_sting.mp3', name: 'Cowboy Stings', about: 'A few short western accents.', sec: 26.1, license: MACLEOD },
  in_the_west: { shelf: 'Music', file: 'music/in_the_west.mp3', name: 'In The West', about: 'A short western theme.', sec: 23.1, license: MACLEOD },
  pale_rider: { shelf: 'Music', file: 'music/pale_rider.mp3', name: 'Pale Rider', about: 'Tense, lonely, short.', sec: 27.7, license: MACLEOD },
  showdown: { shelf: 'Music', file: 'music/showdown.mp3', name: 'Showdown', about: 'Tension before a duel.', sec: 73.1, license: MACLEOD },
  western_streets: { shelf: 'Music', file: 'music/western_streets.mp3', name: 'Western Streets', about: 'A frontier town street, relaxed.', sec: 96, license: MACLEOD },
  smoking_gun: { shelf: 'Music', file: 'music/smoking_gun.mp3', name: 'Smoking Gun', about: 'A confident western, 88 bpm.', sec: 188.2, license: MACLEOD },
  crossing_the_chasm: { shelf: 'Music', file: 'music/crossing_the_chasm.mp3', name: 'Crossing the Chasm', about: 'A grand orchestral build, 100 bpm.', sec: 196.9, license: MACLEOD },
  lost_frontier: { shelf: 'Music', file: 'music/lost_frontier.mp3', name: 'Lost Frontier', about: 'Wide and epic.', sec: 264.9, license: MACLEOD },
  slide_whistle: { shelf: 'Comedy', file: 'sfx/slide_whistle_down.mp3', name: 'Slide Whistle Down', about: 'A falling whistle for anything that drops.', sec: 1.7, license: ELEVEN },
  slide_whistle_up: { shelf: 'Comedy', file: 'sfx/slide_whistle_up.mp3', name: 'Slide Whistle Up', about: 'A rising whistle for a jump or a throw.', sec: 1.4, license: ELEVEN },
  boing: { shelf: 'Comedy', file: 'sfx/spring_boing.mp3', name: 'Spring Boing', about: 'A short wobbling spring.', sec: 1, license: ELEVEN },
  pie_splat: { shelf: 'Comedy', file: 'sfx/pie_splat.mp3', name: 'Pie Splat', about: 'A thick cream pie lands on a face.', sec: 1.6, license: ELEVEN },
  egg_splat: { shelf: 'Comedy', file: 'sfx/egg_splat.mp3', name: 'Egg Splat', about: 'A raw egg cracks and splatters.', sec: 1.8, license: ELEVEN },
  cork_pop: { shelf: 'Comedy', file: 'sfx/cork_pop.mp3', name: 'Cork Pop', about: 'One loud hollow pop.', sec: 0.6, license: ELEVEN },
  bubble_pop: { shelf: 'Comedy', file: 'sfx/bubble_pop.mp3', name: 'Bubble Pop', about: 'A tiny wet pop.', sec: 0.2, license: ELEVEN },
  rubber_snap: { shelf: 'Comedy', file: 'sfx/rubber_snap.mp3', name: 'Rubber Snap', about: 'A thick rubber band snaps back.', sec: 1.5, license: ELEVEN },
  rubber_stretch: { shelf: 'Comedy', file: 'sfx/rubber_stretch.mp3', name: 'Rubber Stretch', about: 'Rubber creaks tighter and tighter.', sec: 4.6, license: ELEVEN },
  squeak_long: { shelf: 'Comedy', file: 'sfx/skin_squeak_long.mp3', name: 'Long Squeak', about: 'Skin slides down smooth metal.', sec: 3.7, license: ELEVEN },
  sparkle_ting: { shelf: 'Comedy', file: 'sfx/sparkle_ting.mp3', name: 'Sparkle Ting', about: 'One bright shimmering glint.', sec: 1.5, license: ELEVEN },
  choir: { shelf: 'Comedy', file: 'sfx/heavenly_choir.mp3', name: 'Heavenly Choir', about: 'A choir sings one bright chord.', sec: 2.7, license: ELEVEN },
  dizzy_birds: { shelf: 'Comedy', file: 'sfx/dizzy_birds.mp3', name: 'Dizzy Birds', about: 'Little birds circle a bumped head.', sec: 2.7, license: ELEVEN },
  spinning_top: { shelf: 'Comedy', file: 'sfx/spinning_top.mp3', name: 'Spinning Top', about: 'Whirls up fast, then slows down.', sec: 2, license: ELEVEN },
  drum_roll: { shelf: 'Comedy', file: 'sfx/snare_drum_roll.mp3', name: 'Snare Drum Roll', about: 'Builds up, then stops dead.', sec: 3.5, license: ELEVEN },
  pile_up: { shelf: 'Comedy', file: 'sfx/pile_up_crash.mp3', name: 'Pile-Up Crash', about: 'People and pots tumble together.', sec: 2.7, license: ELEVEN },
  rubber_chicken: { shelf: 'Comedy', file: 'sfx/rubber_chicken.mp3', name: 'Rubber Chicken', about: 'One long squeaky wheeze.', sec: 2.4, license: ELEVEN },
  gulp: { shelf: 'People', file: 'sfx/big_gulp.mp3', name: 'Big Gulp', about: 'Something big is swallowed.', sec: 1.3, license: ELEVEN },
  lick: { shelf: 'People', file: 'sfx/wet_lick.mp3', name: 'Wet Lick', about: 'One big slurp.', sec: 0.8, license: ELEVEN },
  kiss: { shelf: 'People', file: 'sfx/kiss_smack.mp3', name: 'Kiss Smack', about: 'One loud kiss.', sec: 0.4, license: ELEVEN },
  slap: { shelf: 'People', file: 'sfx/cheek_slap.mp3', name: 'Cheek Slap', about: 'One sharp smack.', sec: 0.2, license: ELEVEN },
  high_five: { shelf: 'People', file: 'sfx/high_five.mp3', name: 'High Five', about: 'Two hands meet.', sec: 1, license: ELEVEN },
  neck_cracks: { shelf: 'People', file: 'sfx/neck_cracks.mp3', name: 'Neck Cracks', about: 'Two crunchy joints.', sec: 1.6, license: ELEVEN },
  stomach_growl: { shelf: 'People', file: 'sfx/stomach_growl.mp3', name: 'Stomach Growl', about: 'A long hungry rumble.', sec: 4.4, license: ELEVEN },
  snore: { shelf: 'People', file: 'sfx/old_man_snore.mp3', name: 'Old Man Snoring', about: 'A rattling breath in, a whistle out.', sec: 3.8, license: ELEVEN },
  whistling: { shelf: 'People', file: 'sfx/innocent_whistling.mp3', name: 'Innocent Whistling', about: 'People whistle as if nothing happened.', sec: 4.8, license: ELEVEN },
  munching: { shelf: 'People', file: 'sfx/corn_munching_loop.mp3', name: 'Corn Munching', about: 'Fast crunchy chewing, loops well.', sec: 5, license: ELEVEN },
  body_thud: { shelf: 'People', file: 'sfx/body_thud_wood.mp3', name: 'Body Thud on Wood', about: 'A heavy fall on planks.', sec: 0.5, license: ELEVEN },
  belly_flop: { shelf: 'People', file: 'sfx/belly_flop_dirt.mp3', name: 'Belly Flop', about: 'A body lands flat on dry dirt.', sec: 1.2, license: ELEVEN },
  boot_scrapes: { shelf: 'People', file: 'sfx/boot_scrapes.mp3', name: 'Boot Scrapes', about: 'Soles scrape on a door mat.', sec: 3.6, license: ELEVEN },
  crowd_stomp: { shelf: 'People', file: 'sfx/crowd_stomp.mp3', name: 'Crowd Stomp', about: 'Everyone steps at once.', sec: 1.3, license: ELEVEN },
  crowd_gasp: { shelf: 'People', file: 'sfx/crowd_gasp.mp3', name: 'Crowd Gasp', about: 'A small crowd gasps together.', sec: 1.7, license: ELEVEN },
  mob_running: { shelf: 'People', file: 'sfx/angry_mob_running_loop.mp3', name: 'Angry Mob Running', about: 'Shouts and fast steps on dirt, loops well.', sec: 10, license: ELEVEN },
  gasp: { shelf: 'People', file: 'sfx/man_gasp.mp3', name: 'Man Gasping', about: 'One sharp frightened breath in.', sec: 0.8, license: ELEVEN },
  scared_breathing: { shelf: 'People', file: 'sfx/scared_breathing.mp3', name: 'Scared Breathing', about: 'Shaky breaths through the nose, loops well.', sec: 8, license: ELEVEN },
  scared_breathing_slow: { shelf: 'People', file: 'sfx/scared_breathing_slow.mp3', name: 'Scared Breathing, Slow', about: 'Longer trembling breaths, held in.', sec: 7.7, license: ELEVEN },
  boots_bridge: { shelf: 'People', file: 'sfx/boots_wood_bridge.mp3', name: 'Boots on a Wooden Bridge', about: 'Slow heavy steps on hollow planks.', sec: 10.3, license: ELEVEN },
  heels_snap: { shelf: 'People', file: 'sfx/boot_heels_snap.mp3', name: 'Boot Heels Snap', about: 'A soldier snaps to attention.', sec: 0.4, license: ELEVEN },
  boot_stomp: { shelf: 'People', file: 'sfx/boot_stomp_plank.mp3', name: 'Boot Stomp on a Plank', about: 'One hard stomp, the plank rattles.', sec: 1.3, license: ELEVEN },
  coat_pocket: { shelf: 'People', file: 'sfx/coat_pocket.mp3', name: 'Coat Pocket', about: 'A gloved hand digs in a wool pocket.', sec: 1.6, license: ELEVEN },
  child_coughs: { shelf: 'People', file: 'sfx/child_coughs.mp3', name: 'Child Coughing', about: 'Three weak coughs in a quiet room.', sec: 2.4, license: ELEVEN },
  child_cough_tired: { shelf: 'People', file: 'sfx/child_cough_tired.mp3', name: 'Child Coughing, Tired', about: 'Two small coughs and a shaky breath.', sec: 4, license: ELEVEN },
  man_panting: { shelf: 'People', file: 'sfx/man_panting.mp3', name: 'Man Panting', about: 'Out of breath after a run, loops well.', sec: 14.4, license: ELEVEN },
  sleeper_snort: { shelf: 'People', file: 'sfx/sleeper_snort.mp3', name: 'Sleeper Snorting', about: 'A big man snorts, half awake, and sinks back.', sec: 3.4, license: ELEVEN },
  run_wood_bridge: { shelf: 'People', file: 'sfx/run_wood_bridge.mp3', name: 'Running on a Wooden Bridge', about: 'One man in boots, fast steps on hollow planks.', sec: 7.7, license: ELEVEN },
  market: { shelf: 'Ambience', file: 'sfx/market_crowd_loop.mp3', name: 'Market Crowd', about: 'A friendly open-air market, loops well.', sec: 28, license: ELEVEN },
  river_falls: { shelf: 'Ambience', file: 'sfx/river_falls_loop.mp3', name: 'River and Waterfall', about: 'A wide river with a big fall behind it, loops well.', sec: 30, license: ELEVEN },
  wind_gust: { shelf: 'Ambience', file: 'sfx/wind_gust.mp3', name: 'Wind Gust', about: 'One gust rises, whistles past and is gone.', sec: 3, license: ELEVEN },
  fort_evening: { shelf: 'Ambience', file: 'sfx/fort_evening_loop.mp3', name: 'Fort at Evening', about: 'A quiet army yard, far voices, light wind, loops well.', sec: 30, license: ELEVEN },
  stove_fire: { shelf: 'Ambience', file: 'sfx/stove_fire_loop.mp3', name: 'Stove Fire', about: 'A small fire crackles inside an iron stove, loops well.', sec: 30, license: ELEVEN },
  hen_cluck: { shelf: 'Animals', file: 'sfx/hen_clucking.mp3', name: 'Hen Clucking', about: 'Three soft curious clucks.', sec: 3.8, license: ELEVEN },
  hen_startled: { shelf: 'Animals', file: 'sfx/hen_startled.mp3', name: 'Hen, Startled', about: 'One sudden squawk.', sec: 1.4, license: ELEVEN },
  hen_angry: { shelf: 'Animals', file: 'sfx/hen_angry.mp3', name: 'Hen, Angry', about: 'A burst of squawks and wing flaps.', sec: 2.4, license: ELEVEN },
  hen_attack: { shelf: 'Animals', file: 'sfx/hen_attack.mp3', name: 'Hen, Attacking', about: 'Rapid screeching and flapping.', sec: 5.9, license: ELEVEN },
  hen_burp: { shelf: 'Animals', file: 'sfx/hen_burp.mp3', name: 'Hen Burp', about: 'A tiny cartoon burp.', sec: 0.8, license: ELEVEN },
  hen_sigh: { shelf: 'Animals', file: 'sfx/hen_sigh.mp3', name: 'Hen Sigh', about: 'A long relieved breath with a soft cluck.', sec: 2.3, license: ELEVEN },
  horse_raspberry: { shelf: 'Animals', file: 'sfx/horse_raspberry.mp3', name: 'Horse Raspberry', about: 'A loud wet blow through the lips.', sec: 1.8, license: ELEVEN },
  bars_gong: { shelf: 'Objects', file: 'sfx/jail_bars_gong.mp3', name: 'Jail Bars Gong', about: 'A body slams into thick iron bars.', sec: 2.6, license: ELEVEN },
  bars_rattle: { shelf: 'Objects', file: 'sfx/jail_bars_rattle.mp3', name: 'Jail Bars Rattle', about: 'Cage bars shaken by hand.', sec: 2.8, license: ELEVEN },
  cage_slam: { shelf: 'Objects', file: 'sfx/cage_door_slam.mp3', name: 'Cage Door Slam', about: 'An iron cage door shuts hard.', sec: 1.6, license: ELEVEN },
  gate_creak: { shelf: 'Objects', file: 'sfx/iron_gate_creak.mp3', name: 'Iron Gate Creak', about: 'A rusty gate swings open.', sec: 5, license: ELEVEN },
  gate_kick: { shelf: 'Objects', file: 'sfx/gate_kick.mp3', name: 'Gate Kick', about: 'A boot kicks an iron gate open.', sec: 1.6, license: ELEVEN },
  padlock: { shelf: 'Objects', file: 'sfx/padlock_open.mp3', name: 'Padlock Click', about: 'An old padlock springs open.', sec: 1.2, license: ELEVEN },
  key_rattle: { shelf: 'Objects', file: 'sfx/key_rattle_box.mp3', name: 'Key Rattling in a Box', about: 'A small key shaken inside wood.', sec: 1.9, license: ELEVEN },
  steam_hiss: { shelf: 'Objects', file: 'sfx/steam_hiss.mp3', name: 'Steam Hiss', about: 'A kettle lets off steam.', sec: 3, license: ELEVEN },
  whoosh: { shelf: 'Objects', file: 'sfx/fast_whoosh.mp3', name: 'Fast Whoosh', about: 'A heavy thing flies past.', sec: 1.2, license: ELEVEN },
  plank_creak: { shelf: 'Objects', file: 'sfx/plank_creak.mp3', name: 'Plank Creak', about: 'An old plank bends under a man.', sec: 3.9, license: ELEVEN },
  plank_creak_long: { shelf: 'Objects', file: 'sfx/plank_creak_long.mp3', name: 'Plank Creak, Long', about: 'Slow groaning wood that ends in cracks.', sec: 4.5, license: ELEVEN },
  rope_strain: { shelf: 'Objects', file: 'sfx/rope_strain.mp3', name: 'Rope Strain', about: 'A thick rope pulls tight.', sec: 2.8, license: ELEVEN },
  rope_creaks: { shelf: 'Objects', file: 'sfx/rope_creaks.mp3', name: 'Rope Creaks', about: 'Twisted fibers creak under a load.', sec: 3.1, license: ELEVEN },
  rope_slip: { shelf: 'Objects', file: 'sfx/rope_slip.mp3', name: 'Rope Slipping', about: 'A thin rope slides through a knot.', sec: 2.8, license: ELEVEN },
  knot_picking: { shelf: 'Objects', file: 'sfx/rope_knot_picking.mp3', name: 'Knot Picking', about: 'Fingernails tug at a tight knot.', sec: 3.9, license: ELEVEN },
  knot_tugs: { shelf: 'Objects', file: 'sfx/rope_knot_tugs.mp3', name: 'Knot Tugs', about: 'Short dry pulls on a knot.', sec: 5.1, license: ELEVEN },
  coin_flick: { shelf: 'Objects', file: 'sfx/coin_flick.mp3', name: 'Coin Flick', about: 'A silver coin rings as it spins in the air.', sec: 3.4, license: ELEVEN },
  coin_catch: { shelf: 'Objects', file: 'sfx/coin_catch.mp3', name: 'Coin Catch', about: 'A coin lands in a glove.', sec: 0.6, license: ELEVEN },
  coin_turning: { shelf: 'Objects', file: 'sfx/coin_turning.mp3', name: 'Coin Turning', about: 'A coin rolls between gloved fingers.', sec: 3.7, license: ELEVEN },
  coin_set_down: { shelf: 'Objects', file: 'sfx/coin_set_down.mp3', name: 'Coin Set Down', about: 'A silver coin is laid on a thick table.', sec: 0.8, license: ELEVEN },
  coin_slide: { shelf: 'Objects', file: 'sfx/coin_slide_wood.mp3', name: 'Coin Sliding on Wood', about: 'Pushed slowly over a table top.', sec: 3, license: ELEVEN },
  coin_spin: { shelf: 'Objects', file: 'sfx/coin_spins_floor.mp3', name: 'Coin Spinning on the Floor', about: 'Drops on planks, rings and spins itself flat.', sec: 6.7, license: ELEVEN },
  bottles_clink: { shelf: 'Objects', file: 'sfx/bottles_clinking.mp3', name: 'Hanging Bottles Clinking', about: 'Small glass bottles swing against each other.', sec: 4.9, license: ELEVEN },
  bottle_peg: { shelf: 'Objects', file: 'sfx/bottle_off_peg.mp3', name: 'Bottle off a Peg', about: 'Lifted very carefully, one tiny clink.', sec: 3, license: ELEVEN },
  glass_taps: { shelf: 'Objects', file: 'sfx/glass_taps_drop.mp3', name: 'Glass Taps and One Drop', about: 'Two taps on a bottle, then a drop in a spoon.', sec: 2.6, license: ELEVEN },
  pen_scratch: { shelf: 'Objects', file: 'sfx/pen_scratching.mp3', name: 'Nib Pen Writing', about: 'A steel nib scratches on thick paper.', sec: 10.7, license: ELEVEN },
  door_creak_slow: { shelf: 'Objects', file: 'sfx/door_creak_slow.mp3', name: 'Door Creak, Slow', about: 'A plank door is opened as quietly as it can be.', sec: 7.7, license: ELEVEN },
  cabin_door: { shelf: 'Objects', file: 'sfx/cabin_door.mp3', name: 'Cabin Door', about: 'The latch lifts and a small wooden door swings.', sec: 5.5, license: ELEVEN },
  door_latch: { shelf: 'Objects', file: 'sfx/door_latch.mp3', name: 'Door Latch', about: 'An iron latch drops into place.', sec: 1.2, license: ELEVEN },
  chair_falls: { shelf: 'Objects', file: 'sfx/chair_falls.mp3', name: 'Chair Falling Over', about: 'A wooden chair tips back and bangs down.', sec: 2.2, license: ELEVEN },
  alarm_bell: { shelf: 'Objects', file: 'sfx/alarm_bell.mp3', name: 'Alarm Bell', about: 'An iron bell rung by hand, fast and urgent.', sec: 9.3, license: ELEVEN },
  rifles_cocked: { shelf: 'Objects', file: 'sfx/rifles_cocked.mp3', name: 'Rifles Cocked', about: 'Two old rifles come up and are cocked.', sec: 1.9, license: ELEVEN },
  rifle_cocked: { shelf: 'Objects', file: 'sfx/rifle_cocked.mp3', name: 'Rifle Cocked', about: 'One heavy metallic clack.', sec: 1.7, license: ELEVEN },
  lantern_squeak: { shelf: 'Objects', file: 'sfx/lantern_squeak.mp3', name: 'Lantern Squeak', about: 'A wire handle squeaks with every step.', sec: 10.7, license: ELEVEN },
  field_drum: { shelf: 'Objects', file: 'sfx/field_drum_hits.mp3', name: 'Field Drum Hits', about: 'Four slow strokes on an old army drum.', sec: 10.4, license: ELEVEN },
  market_morning: { shelf: 'Music', file: 'music/market_morning.mp3', name: 'Market Morning', about: 'A cheerful frontier market waking up.', sec: 48, license: ELEVEN },
  sneaky_plan: { shelf: 'Music', file: 'music/sneaky_plan.mp3', name: 'Sneaky Plan', about: 'Tiptoeing mischief, light and curious.', sec: 90, license: ELEVEN },
  rubber_tension: { shelf: 'Music', file: 'music/rubber_tension.mp3', name: 'Rubber Tension', about: 'A comic pull that keeps getting tighter.', sec: 40, license: ELEVEN },
  silly_romance: { shelf: 'Music', file: 'music/silly_romance.mp3', name: 'Silly Romance', about: 'Love at first sight, with a wink.', sec: 32, license: ELEVEN },
  egg_battle: { shelf: 'Music', file: 'music/egg_battle.mp3', name: 'Egg Battle', about: 'A playful fight, quick and bouncy.', sec: 45, license: ELEVEN },
  freedom_parade: { shelf: 'Music', file: 'music/freedom_parade.mp3', name: 'Freedom Parade', about: 'A proud, happy march.', sec: 55, license: ELEVEN },
  angry_mob: { shelf: 'Music', file: 'music/angry_mob.mp3', name: 'Angry Mob', about: 'Heavy steps coming closer.', sec: 30, license: ELEVEN },
  wild_chase: { shelf: 'Music', file: 'music/wild_chase.mp3', name: 'Wild Chase', about: 'A breathless cartoon chase.', sec: 75, license: ELEVEN },
  cozy_relief: { shelf: 'Music', file: 'music/cozy_relief.mp3', name: 'Cozy Relief', about: 'Safe at last, soft and warm.', sec: 45, license: ELEVEN },
  dawn_dread: { shelf: 'Music', file: 'music/dawn_dread.mp3', name: 'Dawn Dread', about: 'A low drone with a slow uneasy pulse, ends on one held note.', sec: 57.5, license: ELEVEN },
  bedside_lullaby: { shelf: 'Music', file: 'music/bedside_lullaby.mp3', name: 'Bedside Lullaby', about: 'A slow sad piano, a cello joins underneath.', sec: 29.2, license: ELEVEN },
  night_sneak: { shelf: 'Music', file: 'music/night_sneak.mp3', name: 'Night Sneak', about: 'Low plucked bass on tiptoe, long silences.', sec: 24.1, license: ELEVEN },
  dice_throw: { shelf: 'Objects', file: 'sfx/dice_shake_throw.mp3', name: 'Dice Shaken and Thrown', about: 'Two bone dice in cupped hands, then on a plank, two takes.', sec: 7, license: ELEVEN },
  skid_wood: { shelf: 'People', file: 'sfx/skid_wood_planks.mp3', name: 'Boots Skidding on Planks', about: 'A runner brakes hard on a sandy wooden bridge.', sec: 2.5, license: ELEVEN },
  run_dirt: { shelf: 'People', file: 'sfx/run_dirt_fast.mp3', name: 'Sprint on Dirt', about: 'One man in boots, about five steps a second.', sec: 6, license: ELEVEN },
  sneak_sand: { shelf: 'People', file: 'sfx/sneak_steps_sand.mp3', name: 'Sneaking on Sand', about: 'Slow careful steps on sand and fine gravel, two takes.', sec: 18.1, license: ELEVEN },
  slipper_steps: { shelf: 'People', file: 'sfx/slipper_steps_wood.mp3', name: 'Slipper Steps', about: 'Soft slow steps on old floor boards.', sec: 7, license: ELEVEN },
  knees_drop: { shelf: 'People', file: 'sfx/knees_drop_wood.mp3', name: 'Dropping to the Knees', about: 'Both knees hit a wooden floor, two takes.', sec: 4, license: ELEVEN },
  held_tears: { shelf: 'People', file: 'sfx/man_held_tears.mp3', name: 'Holding Back Tears', about: 'A man breathes shakily, sniffs and swallows, two takes.', sec: 12, license: ELEVEN },
  men_laughing: { shelf: 'People', file: 'sfx/campfire_men_laughing.mp3', name: 'Men Laughing by a Fire', about: 'Low chuckles and murmurs from a distance, no words.', sec: 24, license: ELEVEN },
  nicker: { shelf: 'Animals', file: 'sfx/horse_nicker_soft.mp3', name: 'Soft Nicker', about: 'A calm horse answers a gentle hand, two takes.', sec: 6, license: ELEVEN },
  door_knocks: { shelf: 'Objects', file: 'sfx/door_knocks.mp3', name: 'Three Knocks', about: 'Knuckles on a heavy plank door, heard from inside.', sec: 3, license: ELEVEN },
  desk_slam: { shelf: 'Objects', file: 'sfx/desk_slam.mp3', name: 'Palm on a Desk', about: 'A flat hand slams a heavy desk, things on it rattle.', sec: 3, license: ELEVEN },
  stone_on_barrel: { shelf: 'Objects', file: 'sfx/stone_on_barrel.mp3', name: 'Pebble on a Barrel', about: 'A thrown pebble hits an empty barrel and rolls away.', sec: 4, license: ELEVEN },
  struggle_plank: { shelf: 'People', file: 'sfx/struggle_on_plank.mp3', name: 'Struggle on a Plank', about: 'Boots scrape and stumble on a board that gives and creaks.', sec: 8, license: ELEVEN },
  above_clouds: { shelf: 'Ambience', file: 'sfx/wind_above_clouds.mp3', name: 'Wind above the Clouds', about: 'Wide high air with slow swells, no ground sounds.', sec: 25, license: ELEVEN },
  campfire: { shelf: 'Ambience', file: 'sfx/campfire_night_loop.mp3', name: 'Campfire at Night', about: 'Small fire outdoors, soft pops, loops well.', sec: 22, license: ELEVEN },
  storeroom_night: { shelf: 'Ambience', file: 'sfx/storeroom_night_loop.mp3', name: 'Dark Storeroom', about: 'Wind against plank walls and ticking wood, loops well.', sec: 24, license: ELEVEN },
  bridge_wind: { shelf: 'Ambience', file: 'sfx/bridge_wind_night_loop.mp3', name: 'Wind in a Steel Bridge', about: 'Low hollow moaning high above a river, loops well.', sec: 26, license: ELEVEN },
  gust_long: { shelf: 'Ambience', file: 'sfx/wind_gust_long.mp3', name: 'Gust into a Room', about: 'A gust builds up for two seconds and dies down.', sec: 5, license: ELEVEN },
  bridge_chase: { shelf: 'Music', file: 'music/bridge_chase.mp3', name: 'Bridge Chase', about: 'Galloping low strings and drums, no pause to breathe.', sec: 14.6, license: ELEVEN },
  begging_cello: { shelf: 'Music', file: 'music/begging_cello.mp3', name: 'Begging Cello', about: 'One close cello, broken phrases with long silences.', sec: 46, license: ELEVEN },
  bedside_guitar: { shelf: 'Music', file: 'music/bedside_guitar.mp3', name: 'Bedside Guitar', about: 'A slow lullaby on nylon strings, ends on one long chord.', sec: 44, license: ELEVEN },
  stealth_heartbeat: { shelf: 'Music', file: 'music/stealth_heartbeat.mp3', name: 'Stealth Heartbeat', about: 'A low drone and a muffled slow heartbeat, never lets go.', sec: 78, license: ELEVEN },
  night_road: { shelf: 'Music', file: 'music/night_road.mp3', name: 'Night Road', about: 'Sad and always moving on: plucked bass alone, then a cello, then full strings, one warm last chord. 75 bpm.', sec: 60, license: ELEVEN },
  low_strings_surrounded: { shelf: 'Music', file: 'music/low_strings_surrounded.mp3', name: 'Surrounded', about: 'Heavy low strings, a lonely cello joins after half a minute.', sec: 54, license: ELEVEN },
} satisfies Record<string, Recording>;
export type RecordingId = keyof typeof RECORDINGS;

export const recordingUrl = (id: RecordingId) => mediaUrl(`audio/${RECORDINGS[id].file}`);

/** Lapisan rekaman untuk satu efek. */
interface Layer {
  rec: RecordingId;
  gain: number;
  delay?: number;
  rate?: number;
}

/** Efek yang dipasang sebagai kunci di timeline: `b.sfx(12.4, 'gunshot', 0.9, 'caleb')`. */
export const SOUNDS = {
  gunshot: { name: 'Revolver Shot', play: [{ rec: 'revolver', gain: 0.9 }, { rec: 'rifle', gain: 0.35, delay: 0.02, rate: 0.9 }] },
  rifle: { name: 'Echoing Shot', play: [{ rec: 'rifle', gain: 0.9 }] },
  gunCock: { name: 'Revolver Cock', play: [{ rec: 'gun_cock', gain: 0.9 }] },
  horseWhinny: { name: 'Horse Whinny', play: [{ rec: 'neigh', gain: 0.8 }] },
  snort: { name: 'Horse Snort', play: [{ rec: 'snort', gain: 0.8 }] },
  doorSlam: { name: 'Door Slam', play: [{ rec: 'door_slam', gain: 0.8 }] },
  barnDoor: { name: 'Barn Door', play: [{ rec: 'barn_door', gain: 0.85 }] },
  impact: { name: 'Impact or Fall', play: [{ rec: 'door_slam', gain: 0.55, rate: 0.8 }] },
  trainWhistle: { name: 'Steam Train Whistle' },
  thunder: { name: 'Thunder or Dynamite' },
  punch: { name: 'Punch' },
  chime: { name: 'Town Bell' },
  bell: { name: 'Bel' },
  whistle: { name: 'Whistle' },
  click: { name: 'Click' },
  tap: { name: 'Knock' },
  slideWhistle: { name: 'Slide Whistle', play: [{ rec: 'slide_whistle', gain: 0.7 }] },
  slideWhistleUp: { name: 'Slide Whistle Up', play: [{ rec: 'slide_whistle_up', gain: 0.7 }] },
  boing: { name: 'Boing', play: [{ rec: 'boing', gain: 0.8 }] },
  splat: { name: 'Pie Splat', play: [{ rec: 'pie_splat', gain: 0.9 }] },
  eggSplat: { name: 'Egg Splat', play: [{ rec: 'egg_splat', gain: 0.9 }] },
  corkPop: { name: 'Cork Pop', play: [{ rec: 'cork_pop', gain: 0.8 }] },
  bubblePop: { name: 'Bubble Pop', play: [{ rec: 'bubble_pop', gain: 0.7 }] },
  rubberSnap: { name: 'Rubber Snap', play: [{ rec: 'rubber_snap', gain: 0.85 }] },
  rubberStretch: { name: 'Rubber Stretch', play: [{ rec: 'rubber_stretch', gain: 0.7 }] },
  squeak: { name: 'Long Squeak', play: [{ rec: 'squeak_long', gain: 0.6 }] },
  ting: { name: 'Sparkle Ting', play: [{ rec: 'sparkle_ting', gain: 0.6 }] },
  choir: { name: 'Heavenly Choir', play: [{ rec: 'choir', gain: 0.6 }] },
  dizzy: { name: 'Dizzy Birds', play: [{ rec: 'dizzy_birds', gain: 0.6 }] },
  drumRoll: { name: 'Drum Roll', play: [{ rec: 'drum_roll', gain: 0.8 }] },
  pileUp: { name: 'Pile-Up Crash', play: [{ rec: 'pile_up', gain: 0.95 }] },
  gulp: { name: 'Big Gulp', play: [{ rec: 'gulp', gain: 0.8 }] },
  kiss: { name: 'Kiss', play: [{ rec: 'kiss', gain: 0.7 }] },
  slap: { name: 'Slap', play: [{ rec: 'slap', gain: 0.85 }] },
  highFive: { name: 'High Five', play: [{ rec: 'high_five', gain: 0.85 }] },
  bodyThud: { name: 'Body Thud', play: [{ rec: 'body_thud', gain: 0.9 }] },
  bellyFlop: { name: 'Belly Flop', play: [{ rec: 'belly_flop', gain: 0.9 }] },
  barsGong: { name: 'Jail Bars Gong', play: [{ rec: 'bars_gong', gain: 0.9 }] },
  cageSlam: { name: 'Cage Door Slam', play: [{ rec: 'cage_slam', gain: 0.9 }] },
  padlock: { name: 'Padlock Click', play: [{ rec: 'padlock', gain: 0.8 }] },
  whoosh: { name: 'Whoosh', play: [{ rec: 'whoosh', gain: 0.6 }] },
  henCluck: { name: 'Hen Clucking', play: [{ rec: 'hen_cluck', gain: 0.7 }] },
  henStartled: { name: 'Hen, Startled', play: [{ rec: 'hen_startled', gain: 0.8 }] },
  henAngry: { name: 'Hen, Angry', play: [{ rec: 'hen_angry', gain: 0.8 }] },
} satisfies Record<string, { name: string; play?: Layer[] }>;
export type Sound = keyof typeof SOUNDS;
export const layersOf = (s: Sound): readonly Layer[] => (SOUNDS[s] as { play?: Layer[] }).play ?? [];

const fade = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
/** Derap otomatis dari laju kuda (m/s): kuat tiap rekaman dan laju putarnya. */
export const HOOVES: Array<{ rec: RecordingId; gain: number; at(v: number): number; rate(v: number): number }> = [
  { rec: 'hoof_walk', gain: 0.55, at: (v) => (v < 0.4 ? 0 : 1 - fade(v, 2.6, 3.8)), rate: (v) => 0.8 + v * 0.12 },
  { rec: 'hoof_trot', gain: 0.6, at: (v) => fade(v, 2.2, 3.2) * (1 - fade(v, 5.5, 7)), rate: (v) => 0.8 + (v - 2.2) * 0.08 },
  { rec: 'hoof_gallop', gain: 0.75, at: (v) => fade(v, 5, 6.5), rate: (v) => Math.min(1.45, 0.85 + (v - 6) * 0.07) },
];

/** Musik prosedural sederhana untuk mengira-ngira tempo sebelum ada musik sungguhan. */
export interface Mood {
  name: string;
  bpm: number;
  rootHz: number;
  /** Semiton di atas nada dasar. */
  notes: number[];
  /** Dengan perkusi. */
  pulse?: boolean;
  dark?: boolean;
}
export const MOODS = {
  frontier: { name: 'Frontier, calm', bpm: 84, rootHz: 146.83, notes: [0, 3, 5, 7, 10, 12, 10, 7] },
  ranch: { name: 'Ranch, warm', bpm: 96, rootHz: 196, notes: [0, 4, 7, 9, 12, 9, 7, 4] },
  chase: { name: 'Chase', bpm: 144, rootHz: 146.83, notes: [0, 0, 7, 10, 12, 10, 7, 5], pulse: true, dark: true },
  mystery: { name: 'Mystery', bpm: 72, rootHz: 130.81, notes: [0, 1, 5, 7, 8, 7, 5, 1], dark: true },
  saloon: { name: 'Saloon, ceria', bpm: 112, rootHz: 220, notes: [0, 4, 7, 11, 12, 9, 7, 4] },
  mine: { name: 'Mine, tense', bpm: 66, rootHz: 110, notes: [0, 3, 6, 7, 10, 7, 6, 3], dark: true },
  climax: { name: 'Climax', bpm: 152, rootHz: 164.81, notes: [0, 3, 7, 10, 12, 15, 12, 7], pulse: true, dark: true },
  epilogue: { name: 'Ending', bpm: 78, rootHz: 174.61, notes: [0, 4, 7, 12, 14, 12, 9, 7] },
} satisfies Record<string, Mood>;
export type MoodId = keyof typeof MOODS;
