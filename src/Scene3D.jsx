import { useEffect, useRef } from "react";
import * as THREE from "three";

// Low-poly look of every person: skin, hair, suit/jacket, optional shirt panel, tie, trousers, dress
export const LOOKS = {
  priya:  { g: "f", skin: "#d9a37a", hair: "#2a1710", style: "long", jacket: "#3b4a9c", shirt: "#f1f1f1", bottom: "#2f3a7a" },
  rahul:  { g: "m", skin: "#b57a52", hair: "#14100e", jacket: "#20243a", shirt: "#f4f4f4", tie: "#c0392b", bottom: "#20243a" },
  ananya: { g: "f", skin: "#c58b62", hair: "#1b0f0a", style: "bob", jacket: "#3a3a3a", shirt: "#e9e9e9", bottom: "#3a3a3a" },
  arjun:  { g: "m", skin: "#d9a97f", hair: "#2b1a12", jacket: "#7c8aa8", bottom: "#333c55" },
  meera:  { g: "f", skin: "#a8714a", hair: "#0f0c0b", style: "long", jacket: "#4b4fa3", skirt: "#5b5fb5", bottom: "#1a1a1a" },
  karan:  { g: "m", skin: "#c99068", hair: "#1b120e", jacket: "#eeeeee", tie: "#d33a3a", bottom: "#444444" },
  you_f:  { g: "f", skin: "#cf9970", hair: "#1a110d", style: "bob", jacket: "#e4e4e4", bottom: "#2b2b2b" },
  you_m:  { g: "m", skin: "#c58f66", hair: "#18110d", jacket: "#e4e4e4", tie: "#2f6fe0", bottom: "#2b2b2b" },
};

const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });
const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg);
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

function nameTag(name, role) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 80;
  const x = c.getContext("2d");
  x.fillStyle = "rgba(0,0,0,.65)"; x.fillRect(4, 4, 248, 72);
  x.fillStyle = "#f2f2f2"; x.textAlign = "center";
  x.font = "600 30px sans-serif"; x.fillText(name, 128, 38);
  x.fillStyle = "#9a9790"; x.font = "20px sans-serif"; x.fillText(role, 128, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  s.scale.set(1, 0.31, 1);
  s.position.y = 1.95;
  return s;
}

// A seated person built from simple faceted shapes. Local +z is the direction they face.
function makePerson(id, key, info) {
  const L = LOOKS[key], girl = L.g === "f";
  const g = new THREE.Group();
  const skin = mat(L.skin), jacket = mat(L.jacket), legs = mat(L.bottom), hair = mat(L.hair), dark = mat("#161616");

  mesh(g, cyl(0.27, 0.27, 0.05, 8), dark, 0, 0.43, 0); // stool
  mesh(g, cyl(0.04, 0.07, 0.4), dark, 0, 0.2, 0);
  [-0.12, 0.12].forEach((x) => {
    mesh(g, cyl(0.075, 0.065, 0.42), legs, x, 0.54, 0.21).rotation.x = Math.PI / 2; // thigh
    mesh(g, cyl(0.065, 0.055, 0.42), legs, x, 0.27, 0.42); // shin
    mesh(g, box(0.11, 0.06, 0.2), dark, x, 0.03, 0.47); // shoe
  });
  if (L.skirt) mesh(g, cyl(0.24, 0.36, 0.32, 8), mat(L.skirt), 0, 0.6, 0.1);

  const torso = new THREE.Group();
  torso.position.y = 0.5;
  g.add(torso);
  mesh(torso, cyl(0.27, 0.25, 0.6), jacket, 0, 0.3, 0).scale.z = 0.62;
  if (L.shirt) mesh(torso, box(0.13, 0.5, 0.02), mat(L.shirt), 0, 0.3, 0.16);
  if (L.tie) mesh(torso, box(0.045, 0.34, 0.02), mat(L.tie), 0, 0.26, 0.165);

  mesh(g, cyl(0.06, 0.07, 0.14), skin, 0, 1.12, 0); // neck
  const head = new THREE.Group();
  head.position.y = 1.14;
  g.add(head);
  mesh(head, ico(0.17), skin, 0, 0.19, 0).scale.set(0.92, 1.1, 1);
  mesh(head, box(0.035, 0.05, 0.04), skin, 0, 0.17, 0.17); // nose
  const mouth = mesh(head, box(0.07, 0.04, 0.02), mat("#3a1a1a"), 0, 0.1, 0.152);
  mesh(head, ico(girl ? 0.19 : 0.18), hair, 0, girl ? 0.22 : 0.23, girl ? -0.04 : -0.03);
  if (girl) {
    mesh(head, box(0.04, 0.3, 0.12), hair, 0.17, 0.1, -0.02);
    mesh(head, box(0.04, 0.3, 0.12), hair, -0.17, 0.1, -0.02);
    mesh(head, box(0.36, L.style === "long" ? 0.5 : 0.28, 0.1), hair, 0, L.style === "long" ? -0.04 : 0.06, -0.12);
  }

  const arms = [1, -1].map((s) => {
    const up = new THREE.Group();
    up.position.set(s * 0.285, 0.97, 0);
    g.add(up);
    mesh(up, ico(0.075, 0), jacket);
    mesh(up, cyl(0.058, 0.05, 0.3), jacket, 0, -0.15, 0);
    const fore = new THREE.Group();
    fore.position.y = -0.3;
    up.add(fore);
    mesh(fore, cyl(0.05, 0.045, 0.28), jacket, 0, -0.14, 0);
    mesh(fore, ico(0.055, 0), skin, 0, -0.3, 0); // hand
    return { up, fore, s };
  });

  const ring = mesh(g, new THREE.RingGeometry(0.5, 0.65, 40),
    new THREE.MeshBasicMaterial({ color: info.c, transparent: true, opacity: 0, side: THREE.DoubleSide }), 0, 0.012, 0.2);
  ring.rotation.x = -Math.PI / 2;
  g.add(nameTag(info.name, info.role));
  return { id, g, head, mouth, torso, arms, ring, ph: Math.random() * 6 };
}

// You at the front, Priya (moderator) at the back, the rest split left and right
function angles(ids) {
  const others = ids.filter((i) => i !== "priya");
  const L = Math.ceil(others.length / 2), R = others.length - L;
  const ang = { user: 90, priya: 270 };
  others.forEach((id, i) => {
    const left = i % 2 === 0, k = Math.floor(i / 2), n = left ? L : R;
    ang[id] = (left ? 90 : 270) + ((k + 1) * 180) / (n + 1);
  });
  return ang;
}

function clear(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
  });
  group.clear();
}

const tmp = new THREE.Vector3();
function animate(list, activeId, t) {
  const sp = list.find((p) => p.id === activeId);
  for (const p of list) {
    const on = p === sp, ph = p.ph;
    p.torso.scale.y = 1 + 0.012 * Math.sin(t * 1.8 + ph);

    let yaw = 0.15 * Math.sin(t * 0.5 + ph); // listeners look at the speaker
    if (sp && !on) {
      tmp.copy(sp.g.position);
      p.g.worldToLocal(tmp);
      yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
    }
    if (on) yaw = 0.12 * Math.sin(t * 2.2);
    p.head.rotation.y += (yaw - p.head.rotation.y) * 0.08;
    const nod = on ? 0.07 * Math.sin(t * 7) : 0.02 * Math.sin(t * 1.1 + ph);
    p.head.rotation.x += (nod - p.head.rotation.x) * 0.2;

    // mouth: thin line when quiet, opening and closing while speaking
    p.mouth.scale.y = on ? 0.3 + 0.9 * Math.abs(Math.sin(t * 13 + ph)) * (0.7 + 0.3 * Math.sin(t * 4.7)) : 0.1;

    p.arms.forEach((a, i) => {
      const main = on && i === 1; // one arm gestures while talking
      const ux = on ? (main ? -0.95 + 0.3 * Math.sin(t * 3 + ph) : -0.75 + 0.1 * Math.sin(t * 2 + ph)) : -0.5;
      const uz = a.s * (on ? (main ? 0.35 + 0.15 * Math.sin(t * 2.1) : 0.15) : 0.12);
      const fx = on ? (main ? -1.5 + 0.45 * Math.sin(t * 4 + ph) : -1.3) : -1.2;
      a.up.rotation.x += (ux - a.up.rotation.x) * 0.1;
      a.up.rotation.z += (uz - a.up.rotation.z) * 0.1;
      a.fore.rotation.x += (fx - a.fore.rotation.x) * 0.1;
    });
    p.ring.material.opacity += ((on ? 0.9 : 0) - p.ring.material.opacity) * 0.15;
  }
}

export default function Scene3D({ ids, me, active, info }) {
  const box_ = useRef(null);
  const S = useRef({ list: [], people: null });
  const activeRef = useRef(active);
  activeRef.current = active;

  // scene, lights, table, render loop
  useEffect(() => {
    const el = box_.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.Fog(0x000000, 8, 13);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 3.3, 5.2);
    camera.lookAt(0, 0.75, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x222233, 1.1));
    const sun = new THREE.DirectionalLight(0xfff0dd, 2.2);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    const lamp = new THREE.PointLight(0xffb070, 14, 8, 2);
    lamp.position.set(0, 2.2, 0);
    scene.add(lamp);

    mesh(scene, new THREE.CylinderGeometry(1.08, 1.0, 0.08, 14), mat("#5b3b25"), 0, 0.68, 0);
    mesh(scene, cyl(0.22, 0.34, 0.64, 8), mat("#3b2616"), 0, 0.32, 0);
    mesh(scene, new THREE.CircleGeometry(3.4, 40), mat("#101010")).rotation.x = -Math.PI / 2;

    const people = new THREE.Group();
    scene.add(people);
    S.current.people = people;

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const t0 = performance.now();
    renderer.setAnimationLoop(() => {
      animate(S.current.list, activeRef.current, (performance.now() - t0) / 1000);
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      clear(scene);
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  // (re)build the people whenever the group or your avatar changes
  useEffect(() => {
    const { people } = S.current;
    if (!people) return;
    clear(people);
    S.current.list = [];
    const ang = angles(ids);
    [...ids, "user"].forEach((id) => {
      const a = (ang[id] * Math.PI) / 180;
      const x = 1.38 * Math.cos(a), z = 1.38 * Math.sin(a);
      const p = makePerson(id, id === "user" ? `you_${me}` : id, info[id]);
      p.g.position.set(x, 0, z);
      p.g.rotation.y = Math.atan2(-x, -z); // face the table centre
      people.add(p.g);
      S.current.list.push(p);
    });
  }, [ids.join(), me]);

  return <div className="scene" ref={box_} />;
}
