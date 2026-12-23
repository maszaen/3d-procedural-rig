/** Rekam lari Ranger untuk The Last Bloom · Gold Run → src/films/last_bloom/gold_run/ride.json.
 *  npm run ts -- src/films/last_bloom/gold_run/bake.ts
 *  Gerak Caleb di gerbong dihitung terhadap rekaman ini, jadi ulangi keduanya bersama-sama. */
import { writeFileSync } from 'node:fs';
import { Terrain } from '../../../sim/terrain';
import { Kit } from '../../../sim/kit';
import { buildTown } from '../../../sim/town';
import { HorseModel } from '../../../sim/horseModel';
import { bakeRide, packRide } from './ride';

const ground = new Terrain();
buildTown(new Kit(ground, false));
writeFileSync('src/films/last_bloom/gold_run/ride.json', JSON.stringify(packRide(bakeRide(new HorseModel(), ground))));
