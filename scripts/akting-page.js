/** Halaman `npm run akting`: panggung kosong dengan matahari, film set satu scene, dan pemerannya. */
try {
  const { findLook } = await import('/src/studio/castAssets.ts'), { Wardrobe } = await import('/src/studio/models.ts'), { StickmanView } = await import('/src/sim/view.ts');
  const { fovFromFocal } = await import('/src/sim/cameraRig.ts'), { runBundle } = await import('/src/studio/scripts.ts'), { filmSetSpec } = await import('/src/studio/filmSets.ts'), { stages } = await import('/src/sim/acting/show.ts');
  const T = await import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n)));
  const { project, scene: id, file } = window.want;
  if (file) await import(`/${file}`);
  if (project) await runBundle(await (await fetch(`/__rigmo_script?id=${project}`)).json(), `skrip/${project}.js`);
  const S = stages.get(id), O = S?.origin ?? [0, 0, 0];
  if ((project || file) && !S) throw new Error(`${id} tidak punya panggung akting (Stage.open)`);
  const canvas = document.createElement('canvas'), R = new T.WebGLRenderer({ canvas, antialias: !window.want.fast, preserveDrawingBuffer: true, reversedDepthBuffer: true });
  R.shadowMap.enabled = !window.want.fast;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), sun = new T.DirectionalLight(0xfff3dc, 2.7), ground = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshToonMaterial({ color: 0xd9c39a }));
  scene.background = new T.Color(0xbfe0f2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 });
  sun.position.set(O[0] + 7, O[1] + 14, O[2] + 12);
  sun.target.position.set(...O);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.position.set(...O);
  scene.add(sun, sun.target, new T.HemisphereLight(0xdcecff, 0xc9a878, 1.7), ground);
  const actors = new Map(), person = (key, look) => { const view = new StickmanView(), wardrobe = new Wardrobe(findLook(look), view); view.selectRing.visible = false; view.group.userData.who = key; scene.add(view.group); actors.set(key, { view, wardrobe, rig: null }); };
  for (const [k, look] of Object.entries(S?.cast ?? { a: 'jack', b: 'eli' })) person(k, look);
  // Kuda berdiri di tempatnya, supaya pandangan yang terhalang kelihatan sejak di sini.
  const horses = new Map();
  for (const h of S?.horses ?? []) {
    const { HorseModel } = await import('/src/sim/horseModel.ts'), model = new HorseModel();
    model.setCoat(h.coat);
    model.group.position.set(O[0] + h.x, O[1], O[2] + h.z);
    model.group.rotation.y = (h.yaw * Math.PI) / 180;
    horses.set(h.id, { model });
    scene.add(model.group);
  }
  // Benda padat map (pagar, tiang, jembatan) digambar sebagai balok gelap, supaya letak orang terhadapnya terbaca tanpa mapnya.
  const iron = new T.MeshToonMaterial({ color: 0x3a4048 });
  for (const { box, rod, drawn } of S?.solids ?? []) {
    if (drawn) continue;
    const m = new T.Mesh(box ? new T.BoxGeometry(...box.size) : new T.CylinderGeometry(rod.r, rod.r, 1, 10), iron);
    if (box) { m.position.set(...box.at); m.rotation.y = (box.yaw * Math.PI) / 180; } else { const a = new T.Vector3(...rod.a), b = new T.Vector3(...rod.b); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); }
    m.position.add(new T.Vector3(...O));
    m.castShadow = m.receiveShadow = true;
    m.name = 'solid';
    scene.add(m);
  }
  const before = new Set(scene.children), set = S && filmSetSpec(id).build({ root: new T.Group(), scene }), added = scene.children.filter((c) => !before.has(c));
  const cam = new T.PerspectiveCamera(40, 16 / 9, 0.05, 200), sheet = document.createElement('canvas'), g = sheet.getContext('2d'), cast = { actors, horses, locate: () => null };
  const aim = (f, eye) => {
    const c = eye ? { eye: eye.slice(0, 3), at: eye.slice(3, 6), mm: eye[6] ?? 35 } : S.show.camera(S.show.script(f));
    cam.fov = fovFromFocal(c.mm);
    cam.updateProjectionMatrix();
    cam.position.set(c.eye[0] + O[0], c.eye[1] + O[1], c.eye[2] + O[2]);
    cam.lookAt(c.at[0] + O[0], c.at[1] + O[1], c.at[2] + O[2]);
    return c;
  };
  const label = (text, x, y, w) => { g.font = 'bold 13px sans-serif'; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x, y, w, 17); g.fillStyle = '#ffe27a'; g.fillText(text, x + 4, y + 13); };
  if (window.want.cin) {
    const { review } = await import('/scripts/motion-page.js');
    window.review = review({ stage: S, actors, set, cast, scene, cam, renderer: R, canvas, cin: window.want.cin, fast: window.want.fast });
  }
  window.stage = {
    /** Rentang frame film satu shot. */
    span(name) { const s = S.show.find(name.replace(/_/g, ' ')); return [s.film0, s.film0 + s.filmLen - 1]; },
    list() { return S.show.takes.map((k, i) => `${i + 1}. ${k.setup ? `  ${k.shots[0].name} ${k.setup.name ?? ''} ${Math.round(S.show.film(k.from))}+${Math.round(S.show.film(S.show.takes[i + 1]?.from ?? S.show.length)) - Math.round(S.show.film(k.from))} (frame ${k.setup.f})` : k.shots.map((s) => `${s.name} ${s.film0}+${s.filmLen} (akting ${s.len.toFixed(0)})`).join(' | ')}`).join('\n') + `\n${S.show.film24} frame film = ${(S.show.film24 / 24).toFixed(1)} detik, ${S.show.takes.length} pengambilan gambar`; },
    sheet(a, b, step, cols, w, eyes) {
      const h = Math.round((w * 9) / 16), list = [];
      for (let f = a; f <= b; f += step) for (const eye of eyes ?? [null]) list.push([f, eye]);
      sheet.width = Math.min(cols, list.length) * w;
      sheet.height = Math.ceil(list.length / cols) * h;
      list.forEach(([f, eye], i) => {
        set.update(f / 24, cast);
        aim(f, eye);
        R.setSize(w, h, false);
        R.render(scene, cam);
        const x = (i % cols) * w, y = Math.floor(i / cols) * h;
        g.drawImage(canvas, x, y);
        const t = S.show.script(f), shot = S.show.shotAt(t);
        label(`${f}  ${shot.name} ${(t - shot.from).toFixed(0)}`, x, y, 30 + 7 * (shot.name.length + 9));
      });
      return sheet.toDataURL('image/jpeg', 0.9);
    },
    async faces(cols, w) {
      const { FACES, CALM } = await import('/src/sim/acting/faces.ts'), { createWorldPose, rebuildDerivedJoints } = await import('/src/sim/worldPose.ts'), names = Object.keys(FACES), wp = createWorldPose(), near = new T.PerspectiveCamera(20, 1, 0.05, 50), two = [...actors.keys()].slice(0, 2);
      if (set) added.forEach((o) => { o.visible = false; });
      wp.pelvis.set(0, 60, 0);
      rebuildDerivedJoints(wp);
      scene.background = new T.Color(0xf2ead8);
      sheet.width = cols * w;
      sheet.height = Math.ceil(names.length / cols) * w;
      names.forEach((n, i) => {
        const who = actors.get(two[i % two.length]);
        for (const q of actors.values()) q.view.group.visible = q === who;
        who.view.applyWorldPose(wp, { face: { p: { ...CALM, ...FACES[n], phase: 10 }, version: 1e6 + i } });
        who.wardrobe.updateWorld(wp);
        near.position.set(wp.headC.x + 0.12, wp.headC.y - 0.03, wp.headC.z + 1.62);
        near.lookAt(wp.headC.x, wp.headC.y + 0.02, wp.headC.z);
        R.setSize(w, w, false);
        R.render(scene, near);
        const x = (i % cols) * w, y = Math.floor(i / cols) * w;
        g.drawImage(canvas, x, y);
        label(n, x, y + w - 17, w);
      });
      return sheet.toDataURL('image/jpeg', 0.92);
    },
    /** Muka yang menghadap kamera tapi terpotong tepi layar, tertutup benda, atau matanya kena jeruji. */
    check(step) {
      const ray = new T.Raycaster(), P = new T.Vector3(), Q = new T.Vector3(), N = new T.Vector3(), rows = {}, face = [[0, 0.02, 0.2], [-0.07, 0.05, 0.19], [0.07, 0.05, 0.19], [0, -0.07, 0.19], [0, 0.12, 0.17]];
      const owner = (o) => { for (let q = o; q; q = q.parent) if (q.userData.who) return q.userData.who; return o.parent?.name || 'benda'; }, spans = (l) => { const o = []; for (const x of l) { const q = o[o.length - 1]; if (q && x - q[1] <= step) q[1] = x; else o.push([x, x]); } return o.map((q) => (q[0] === q[1] ? q[0] : `${q[0]}-${q[1]}`)).join(','); };
      for (let f = 0; f < S.show.film24; f += step) {
        set.update(f / 24, cast);
        const row = (rows[aim(f).shot.name] ??= {}), solid = [];
        scene.updateMatrixWorld(true);
        scene.traverseVisible((o) => { if (o.isMesh && o !== ground) solid.push(o); });
        const first = (head, p) => { const w = head.localToWorld(new T.Vector3(...p)), dir = w.sub(cam.position), far = dir.length(); ray.set(cam.position, dir.normalize()); ray.near = 0.05; ray.far = far - 0.05; return ray.intersectObjects(solid, false).find((x) => { for (let q = x.object; q; q = q.parent) if (q === head) return false; return true; }); };
        for (const [who, a] of actors) {
          if (!a.view.group.visible) continue;
          const head = a.view.headGroup;
          head.getWorldPosition(P);
          Q.copy(P).project(cam);
          const to = cam.position.clone().sub(P), d = to.length(), r = 0.2 / (d * Math.tan((cam.fov * Math.PI) / 360));
          if (to.dot(cam.getWorldDirection(N)) > 0 || Math.abs(Q.x) > 1 + r / 1.78 || Math.abs(Q.y) > 1 + r) continue;
          const e = (row[who] ??= { seen: 0, r: 0, cut: [], hid: [], by: new Set(), eyes: 0 });
          if (N.set(0, 0, 1).transformDirection(head.matrixWorld).dot(to.normalize()) < 0.15) continue;
          e.seen++;
          e.r = Math.max(e.r, r);
          if (Math.abs(Q.x) + (r * 0.75) / 1.78 > 1 || Q.y + r * 0.7 > 1 || Q.y - r * 0.8 < -1) e.cut.push(f);
          const hits = face.map((p) => first(head, p));
          if (hits[1] || hits[2]) e.eyes++;
          if (hits.filter(Boolean).length >= 3) { e.hid.push(f); hits.forEach((h) => h && e.by.add(owner(h.object))); }
        }
      }
      return Object.entries(rows).map(([shot, row]) => {
        const lines = Object.entries(row).flatMap(([who, e]) => { const b = [e.cut.length && `terpotong ${spans(e.cut)}`, e.hid.length && `tertutup ${spans(e.hid)} oleh ${[...e.by].join('/')}`, e.eyes > e.seen * 0.45 && e.r > 0.2 && `mata kena jeruji atau benda ${e.eyes}/${e.seen}`].filter(Boolean); return b.length ? [`    ${who} (muka ${Math.round(e.r * 100)}% tinggi layar): ${b.join(' | ')}`] : []; });
        return `  ${shot}${lines.length ? '\n' + lines.join('\n') : ': baik'}`;
      }).join('\n');
    },
  };
} catch (e) {
  window.stageError = String(e.stack ?? e);
}
