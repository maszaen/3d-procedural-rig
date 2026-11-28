export default [
  { js: `e.set({map:'town'}); await new Promise(r=>setTimeout(r,3000));
    const pts = [[-12.5,12],[-12.5,9.2],[-12.5,7.2],[-12.5,6.6],[-16.8,13.2],[-8.9,10.6],[37.5,-9.4],[37.5,-6.6],[37.5,-5.4],[39.5,-1.2],[48,-1.2],[30,5.5],[45.4,2],[47.6,2.6],[-119.8,-3]];
    return pts.map(([x,z])=>[x,z,+e.terrain.heightAt(x,z,0.5).toFixed(3)]);` },
];
