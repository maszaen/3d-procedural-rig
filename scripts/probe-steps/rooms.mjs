export default [
  { js: `e.set({map:'town'}); await new Promise(r=>setTimeout(r,3000)); return e.terrain.rooms.map(r=>({id:r.id,cx:+r.cx.toFixed(2),cz:+r.cz.toFixed(2),yaw:+r.yaw.toFixed(2),hu:+r.hu.toFixed(2),hv:+r.hv.toFixed(2),f:r.floorY??r.y0,keys:Object.keys(r).join(',')}));` },
];
