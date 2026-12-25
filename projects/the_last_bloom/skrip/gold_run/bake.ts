/** Rekam lari Ranger untuk The Last Bloom · Gold Run:
 *    npm run ts -- projects/the_last_bloom/skrip/gold_run/bake.ts <keluar.json>
 *  Gerak Caleb di gerbong (stunt.json) dihitung terhadap rekaman ini, jadi ride.json dan stunt.json diganti bersama-sama. */
import { writeFileSync } from 'node:fs';
import { HorseModel } from 'rigmo/sim/horseModel';
import { Kit } from 'rigmo/sim/kit';
import { packRide, recordRide } from 'rigmo/sim/rideTake';
import { Terrain } from 'rigmo/sim/terrain';
import { buildTown } from 'rigmo/sim/town';
import { RIDE } from './ride';

const ground = new Terrain();
buildTown(new Kit(ground, false));
writeFileSync(process.argv[2], JSON.stringify(packRide(recordRide(new HorseModel(), ground, RIDE))));
