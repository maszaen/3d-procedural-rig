import { bridgeSet } from '../jembatan/redrock';
import { lever, stage } from './panggung';
import './a_koin';
import './b_teriak';
import './c_kacau';
import './d_mati';
import { SNAP } from './e_pisau';
import './f_jatuh';
import './g_asap';
import './h_arus';
import './bibir';
import './badan';
import './badan2';
import { board } from './papan';
import './latar';

bridgeSet(stage, lever, { until: () => SNAP, plank: board });
stage.open();
