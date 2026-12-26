/**
 * Katalog aset: semua benda siap pakai yang bukan kendaraan (itu di src/sim/vehicles/catalog.ts) dan bukan pemeran
 * (src/studio/cast.ts). Cek di sini dulu sebelum membuat benda baru, dan daftarkan yang baru di sini.
 *
 * Dua cara memakai:
 *  - di map:  { kind: 'asset', asset: 'gold_chest', x, z, yaw }   (elemen map, tanpa kode)
 *  - di scene: `asset('gold_chest')` dari film set, bila bendanya harus bergerak atau dipegang aktor
 *
 * Satuan meter, alas di y = 0, muka menghadap +z.
 */
import type * as THREE from 'three';
import { balloons, banjo, broom, bunting, candyRack, hammer, handFan, ladder, laundry, marketStall, mug, seesaw, stilt, strawBale } from './fair';
import { farmhouseRoom } from './farmhouse';
import { drumStick, fieldDrum, medicineBottle, rifle, silverDollar, springBoard, timber } from './fieldProps';
import { goldBar, goldChest, satchel } from './goldProps';
import { apple, crate, lunchPail, payBag, pocketWatch, stone, watchChain } from './handProps';
import { henModel, henNest } from './hen';
import { campfire, die, litWindow, logSeat } from './campProps';
import { compress, cotBed, curtain, driedBunch, inkwell, ironStove, lastFlower, nibPen, nightStand, oilLamp, openLedger, papers, quilt, ragDoll, spoon, stool, tinCup, washBasin } from './homeProps';
import { jailWagon } from './jailWagon';
import { nooseKnot } from './rope';
import { bigKey, corn, egg, feather, handMirror, hoop, lollipop, padlock, parasol, pie, pieTower, rollingPin, slingshot, tomato, tray, wig } from './slapstick';
import { clerkChair, clerkDesk, fullSack, stencilCrate, storehouse } from './storehouse';
import { emptySacks, handTruck, lantern, ledger, pickaxe, ropeCoil, waterBarrel } from './westProps';
import { buildAnfoLoadingTruck, buildBlastholeDrillRig, buildSeismographStation } from '../sim/vehicles/miningBlastAssets';
import {
  buildAirportTugAndCarts, buildBillionaireYacht, buildExecutiveJet, buildFordNucleon1958, buildJetwayBridge,
  buildLuxurySmartphone, buildWidebodyAirliner,
} from '../sim/vehicles/nucleonVehicles';

export interface AssetEntry {
  name: string;
  about: string;
  group: 'Handheld' | 'Old West' | 'Street Fair' | 'Slapstick' | 'Mining' | 'Modern City' | 'Buildings';
  build?: () => THREE.Object3D;
  /** Model glb: ditaruh lewat elemen `glb`. */
  glb?: { url: string; scale: number };
  /** Diisi bila ada batasan pemakaian. */
  license?: string;
  /** Tapak padat [lebar, dalam, tinggi] saat dipakai sebagai elemen map. */
  solid?: [number, number, number];
}

export const ASSETS = {
  gold_bar: { group: 'Handheld', name: 'Gold Bar', about: '20 cm, fits in a hand.', build: () => goldBar() },
  gold_chest: { group: 'Old West', name: 'Gold Chest', about: 'Hinged wooden chest, 60 × 94 cm. The lid and padlock can move.', build: () => goldChest().group, solid: [0.6, 0.94, 0.56] },
  satchel: { group: 'Handheld', name: 'Leather Satchel', about: 'Worn across the body at the hip.', build: () => satchel().group },
  pocket_watch: { group: 'Handheld', name: 'Pocket Watch', about: '49 mm gold watch. The cover opens and the time can be set.', build: () => pocketWatch().group },
  watch_chain: { group: 'Handheld', name: 'Watch Chain', about: 'A chain that hangs between two points.', build: () => watchChain().group },
  lunch_pail: { group: 'Handheld', name: 'Lunch Pail', about: 'Enamel pail with a latch and a lid that opens.', build: () => lunchPail().group },
  pay_bag: { group: 'Handheld', name: 'Pay Pouch', about: 'Canvas pouch printed with the crew name.', build: () => payBag('WEST') },
  apple: { group: 'Handheld', name: 'Apple', about: 'Red apple with a stem.', build: () => apple() },
  stone: { group: 'Handheld', name: 'Rock', about: 'A fist-sized rock.', build: () => stone() },
  silver_dollar: { group: 'Handheld', name: 'Silver Dollar', about: '38 mm coin with a raised star, lettering and a reeded edge. Pinched with `Human.pinched`.', build: () => silverDollar() },
  medicine_bottle: { group: 'Handheld', name: 'Medicine Bottle', about: 'Small corked glass bottle with a paper label. Hangs at the neck with `Pendant`.', build: () => medicineBottle() },
  rifle: { group: 'Old West', name: 'Army Rifle', about: 'Single-shot rifle, barrel along +z, sights along +y. Held at rest with `orderArms`.', build: () => rifle() },
  field_drum: { group: 'Old West', name: 'Field Drum', about: 'Red army snare drum with rope tension and hoops. Played with `drummer`.', build: () => fieldDrum() },
  drum_stick: { group: 'Handheld', name: 'Drumstick', about: 'Held at the origin, tip along +z.', build: () => drumStick() },
  timber: { group: 'Old West', name: 'Squared Timber', about: 'Hewn beam along +z with grain, checks and end rings. Length and thickness can be chosen.', build: () => timber(2.4) },
  spring_board: { group: 'Old West', name: 'Plank', about: 'Long worn plank that bends under a person. Moves with `Lever`.', build: () => springBoard(-1.2, 1.2).group },
  noose_knot: { group: 'Old West', name: 'Hanging Knot', about: 'Six wraps of thick hemp. The whole rope with its loop is `HangRope`.', build: () => nooseKnot().group },
  crate: { group: 'Old West', name: 'Cargo Crate', about: 'Plank crate that two hands can lift.', build: () => crate().group, solid: [0.6, 0.45, 0.45] },
  water_barrel: { group: 'Old West', name: 'Water Barrel', about: 'Wooden barrel with iron hoops, filled with water.', build: () => waterBarrel(), solid: [0.6, 0.6, 0.9] },
  hand_truck: { group: 'Old West', name: 'Hand Truck', about: 'Two-wheeled cart for the cargo deck.', build: () => handTruck() },
  rope_coil: { group: 'Old West', name: 'Rope Coil', about: 'Coiled deck rope.', build: () => ropeCoil() },
  empty_sacks: { group: 'Old West', name: 'Sack Pile', about: 'Five empty burlap sacks.', build: () => emptySacks() },
  pickaxe: { group: 'Old West', name: 'Pickaxe', about: 'Pickaxe with a 90 cm wooden handle.', build: () => pickaxe() },
  ledger: { group: 'Handheld', name: 'Ledger', about: 'Leather-bound cash book, 21 × 27 cm.', build: () => ledger() },
  lantern: { group: 'Old West', name: 'Lantern', about: 'A lit oil lantern with its own light.', build: () => lantern().o },
  oil_lamp: { group: 'Handheld', name: 'Oil Lamp', about: 'Glass chimney and a flame that can be turned down. Light it with `Lamps.glow`.', build: () => oilLamp().group },
  open_ledger: { group: 'Handheld', name: 'Open Ledger', about: 'Large account book lying open, both pages written.', build: () => openLedger() },
  inkwell: { group: 'Handheld', name: 'Inkwell', about: 'Squat glass pot of ink.', build: () => inkwell() },
  nib_pen: { group: 'Handheld', name: 'Nib Pen', about: 'Held at the origin, nib along +z.', build: () => nibPen() },
  papers: { group: 'Handheld', name: 'Loose Papers', about: 'A few sheets on a desk.', build: () => papers() },
  tin_cup: { group: 'Handheld', name: 'Tin Cup', about: 'Enamel mug with a handle.', build: () => tinCup() },
  spoon: { group: 'Handheld', name: 'Spoon', about: 'Pinched at the handle, bowl at the far end.', build: () => spoon() },
  last_flower: { group: 'Old West', name: 'Potted Flower', about: 'One red flower in a clay pot. It can droop and lose its petals one by one.', build: () => lastFlower().group },
  dried_bunch: { group: 'Old West', name: 'Dried Flowers', about: 'A tied bunch that hangs from a beam.', build: () => driedBunch() },
  cot_bed: { group: 'Old West', name: 'Child\'s Bed', about: 'Wooden bed with a mattress. The quilt is a separate asset.', build: () => cotBed(), solid: [1.05, 1.7, 0.6] },
  quilt: { group: 'Old West', name: 'Patchwork Quilt', about: 'Rises and falls with the sleeper and can be pulled up.', build: () => quilt().group },
  stool: { group: 'Old West', name: 'Stool', about: 'Three-legged, 40 cm.', build: () => stool(), solid: [0.36, 0.36, 0.4] },
  campfire: { group: 'Old West', name: 'Campfire', about: 'Ring of stones, burning logs and embers. `burn` drives the flames, `Lamps.glow` lights the scene.', build: () => { const fire = campfire(); fire.burn(1, 6); return fire.group; }, solid: [0.9, 0.9, 0.35] },
  log_seat: { group: 'Old West', name: 'Log Seat', about: 'A cut trunk to sit on by the fire, 40 cm high.', build: () => logSeat(), solid: [1, 0.4, 0.4] },
  lit_window: { group: 'Old West', name: 'Lit Window', about: 'Warm window at night with shutters. `shade` moves a figure behind the glass.', build: () => litWindow().group },
  die: { group: 'Handheld', name: 'Bone Die', about: 'One die, 2.6 cm, with real pips.', build: () => die() },
  compress: { group: 'Handheld', name: 'Damp Cloth', about: 'Folded cloth for a hot forehead.', build: () => compress() },
  night_stand: { group: 'Old West', name: 'Night Stand', about: 'Small table with one drawer.', build: () => nightStand(), solid: [0.44, 0.36, 0.5] },
  iron_stove: { group: 'Old West', name: 'Iron Stove', about: 'Pot-bellied stove with a kettle and a pipe. The fire glows through the door.', build: () => ironStove().group, solid: [0.56, 0.56, 1] },
  rag_doll: { group: 'Handheld', name: 'Rag Doll', about: 'Red yarn hair, sits by itself.', build: () => ragDoll() },
  wash_basin: { group: 'Handheld', name: 'Wash Basin', about: 'Enamel bowl with a jug and a cloth.', build: () => washBasin() },
  curtain: { group: 'Old West', name: 'Curtain', about: 'A short cotton curtain that breathes in the draught.', build: () => curtain().mesh },
  stencil_crate: { group: 'Old West', name: 'Stencilled Crate', about: 'Supply crate with two printed lines and a red cross.', build: () => stencilCrate(), solid: [0.6, 0.45, 0.4] },
  full_sack: { group: 'Old West', name: 'Full Sack', about: 'Tied grain sack, 60 cm.', build: () => fullSack(), solid: [0.4, 0.4, 0.6] },
  clerk_chair: { group: 'Old West', name: 'Clerk\'s Chair', about: 'Armchair with a slatted back and a leather seat.', build: () => clerkChair(), solid: [0.55, 0.55, 1] },
  clerk_desk: { group: 'Old West', name: 'Clerk\'s Desk', about: 'Plank top on two drawer pedestals, open in the middle.', build: () => clerkDesk(), solid: [0.7, 1.5, 0.7] },
  jail_wagon: { group: 'Old West', name: 'Jail Wagon', about: 'Barred cage on a wagon with a driver\'s bench. The rear door and wheels can turn, and the bars facing the camera can be hidden.', build: () => jailWagon().group, solid: [6.4, 2.1, 3.6] },
  hen: { group: 'Old West', name: 'Hen', about: 'White hen with moving neck, beak, wings and eyelids. Acted with `Hen`.', build: () => henModel().root },
  hen_nest: { group: 'Old West', name: 'Hen Nest', about: 'Wooden crate full of straw for a brooding hen.', build: () => henNest(), solid: [0.5, 0.45, 0.45] },
  straw_bale: { group: 'Old West', name: 'Straw Bale', about: 'Tied bale, also a seat.', build: () => strawBale(), solid: [0.95, 0.55, 0.5] },
  market_stall: { group: 'Street Fair', name: 'Market Stall', about: 'Striped awning over crates of fruit. Colors and goods can be chosen, the awning edge flutters.', build: () => marketStall().group, solid: [2.4, 1.2, 2.4] },
  bunting: { group: 'Street Fair', name: 'Bunting', about: 'Eight meters of colored pennants between two points, waving.', build: () => bunting([-4, 3.2, 0], [4, 3.2, 0]).group },
  balloons: { group: 'Street Fair', name: 'Balloons', about: 'A bunch of nine balloons tied at the hand.', build: () => balloons().group },
  laundry: { group: 'Street Fair', name: 'Clothesline', about: 'Washing between two posts, blowing in the wind.', build: () => laundry().group, solid: [3.5, 0.3, 2.1] },
  seesaw: { group: 'Street Fair', name: 'Seesaw', about: 'A plank on a barrel. The plank can tilt.', build: () => seesaw().group, solid: [3, 0.6, 0.7] },
  banjo: { group: 'Street Fair', name: 'Banjo', about: 'Neck along +x, face toward +z.', build: () => banjo() },
  broom: { group: 'Street Fair', name: 'Broom', about: 'Straw broom, 1.4 m.', build: () => broom() },
  ladder: { group: 'Street Fair', name: 'Ladder', about: 'Wooden ladder, 2.6 m.', build: () => ladder() },
  hand_fan: { group: 'Street Fair', name: 'Hand Fan', about: 'Folding fan, open.', build: () => handFan() },
  mug: { group: 'Street Fair', name: 'Beer Mug', about: 'Wooden mug with foam.', build: () => mug() },
  hammer: { group: 'Street Fair', name: 'Hammer', about: 'Held at the origin, head up.', build: () => hammer() },
  stilt: { group: 'Street Fair', name: 'Stilt', about: 'One stilt, 1.75 m, foot step at 62 cm.', build: () => stilt() },
  candy_rack: { group: 'Street Fair', name: 'Candy Rack', about: 'Straw pole full of lollipops, carried by a street seller.', build: () => candyRack() },
  hoop: { group: 'Street Fair', name: 'Hoop', about: 'Wooden rolling hoop.', build: () => hoop() },
  pie: { group: 'Slapstick', name: 'Cream Pie', about: 'In its tin, ready to throw. `splat`, `creamFace` and `lensPie` are the result.', build: () => pie() },
  tray: { group: 'Slapstick', name: 'Tray', about: 'Round metal tray, 43 cm.', build: () => tray() },
  pie_tower: { group: 'Slapstick', name: 'Pie Tower', about: 'Three cream pies stacked on a tray.', build: () => pieTower() },
  big_key: { group: 'Slapstick', name: 'Big Key', about: 'Oversized golden key hanging from its ring, 31 cm.', build: () => bigKey() },
  hand_mirror: { group: 'Slapstick', name: 'Hand Mirror', about: 'Round golden mirror, held by its handle.', build: () => handMirror() },
  feather: { group: 'Slapstick', name: 'Feather', about: 'One white hen feather.', build: () => feather() },
  egg: { group: 'Slapstick', name: 'Egg', about: 'Brown egg. `crackedEgg` opens in two.', build: () => egg() },
  corn: { group: 'Slapstick', name: 'Corn Cob', about: 'With leaves and separate kernels.', build: () => corn() },
  tomato: { group: 'Slapstick', name: 'Tomato', about: 'Made for throwing.', build: () => tomato() },
  lollipop: { group: 'Slapstick', name: 'Lollipop', about: 'Swirl candy on a stick, any color.', build: () => lollipop() },
  parasol: { group: 'Slapstick', name: 'Parasol', about: 'Pink and cream, open.', build: () => parasol() },
  wig: { group: 'Slapstick', name: 'Wig', about: 'A tall ginger hairdo, worn in head space.', build: () => wig() },
  rolling_pin: { group: 'Slapstick', name: 'Rolling Pin', about: 'Held in the middle.', build: () => rollingPin() },
  slingshot: { group: 'Slapstick', name: 'Slingshot', about: 'With its rubber band pulled back.', build: () => slingshot() },
  padlock: { group: 'Slapstick', name: 'Padlock', about: 'Oversized brass lock. The shackle opens.', build: () => padlock().group },
  drill_rig: { group: 'Mining', name: 'Blast Hole Drill', about: 'Tracked drill rig. The mast and drill rod can move.', build: () => buildBlastholeDrillRig().root, solid: [3, 6, 4] },
  anfo_truck: { group: 'Mining', name: 'ANFO Truck', about: 'Explosives tanker with a charging arm.', build: () => buildAnfoLoadingTruck().root, solid: [2.6, 8, 3.4] },
  seismograph: { group: 'Mining', name: 'Seismograph Station', about: 'Ground vibration monitor on a tripod.', build: () => buildSeismographStation() },
  ford_nucleon: { group: 'Modern City', name: 'Ford Nucleon 1958', about: 'Concept car for display, cannot be driven.', build: () => buildFordNucleon1958(), solid: [2, 5, 1.4] },
  executive_jet: { group: 'Modern City', name: 'Private Jet', about: 'Executive jet.', build: () => buildExecutiveJet(), solid: [3, 17, 4] },
  airliner: { group: 'Modern City', name: 'Airliner', about: 'Wide-body aircraft.', build: () => buildWidebodyAirliner(), solid: [7, 60, 8] },
  jetway: { group: 'Modern City', name: 'Jet Bridge', about: '24 m passenger bridge.', build: () => buildJetwayBridge() },
  airport_tug: { group: 'Modern City', name: 'Baggage Tug', about: 'Airport tractor with baggage carts.', build: () => buildAirportTugAndCarts(), solid: [1.8, 9, 1.6] },
  yacht: { group: 'Modern City', name: 'Superyacht 70 m', about: 'Private cruiser with a turning radar.', build: () => buildBillionaireYacht().root },
  smartphone: { group: 'Handheld', name: 'Phone', about: 'Modern phone with a lit screen.', build: () => buildLuxurySmartphone() },
  storehouse: { group: 'Buildings', name: 'Fort Storehouse', about: 'Log building with a complete interior: shelves of medicine, bottles on pegs, desk, door and an alarm bell with a cord.', build: () => storehouse().group },
  farmhouse_room: { group: 'Buildings', name: 'Farmhouse Bedroom', about: 'Whitewashed room with a child\'s bed, stove, lamp and drying flowers. Door and curtains move.', build: () => farmhouseRoom().group },
  vintage_house: {
    group: 'Buildings', name: 'Vintage House', about: 'American wooden house with an interior, from a glb file.',
    glb: { url: '/models/lab/american_vintage_house.glb', scale: 0.01 },
    license: 'CC-BY-NC 4.0 (Katydid, Sketchfab): do not use it in monetized videos or client work.',
    solid: [14, 12, 7],
  },
} satisfies Record<string, AssetEntry>;

export type AssetId = keyof typeof ASSETS;

/** Buat satu aset untuk dipakai di film set. */
export function asset(id: AssetId): THREE.Object3D {
  const { build }: AssetEntry = ASSETS[id];
  if (!build) throw new Error(`Asset ${id} is a glb file: place it with the map element { kind: 'glb' }`);
  return build();
}
