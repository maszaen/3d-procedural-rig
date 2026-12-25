/** Gerak Caleb di luar pelana: berdiri di punggung kuda, lompat ke gerbong, ambil emas, lompat balik. Rekamannya terhadap gerbong emas. */
import { poseTake, type PoseRows } from 'rigmo/sim/poseTake';
import { FPS, goldCar } from './marks';
import data from './stunt.json';

const take = poseTake(data as PoseRows, FPS, goldCar);
export const STUNT = { from: take.from, to: take.to }, stuntPose = take.at;
