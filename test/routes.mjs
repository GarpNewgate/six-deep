// Every map has to come out the same whatever was built before it, and its finished routes have to fit. If they don't, a big map is worked out on the player's device and runs it out of memory. node test/routes.mjs
import { ALLMAPS as M } from '../game/js/maps/index.js'; import { Nav } from '../game/js/sim/nav.js'; import fs from 'fs'; import zlib from 'zlib';
const ids = Object.keys(M), data = Object.fromEntries(ids.map(id => [id, new Uint8Array(zlib.gunzipSync(fs.readFileSync(`game/assets/nav/${id}.bin`)))])); let bad = 0;
const fits = (id, after) => { const n = Object.create(Nav.prototype); n.w = M[id]().world; if (!n.load(data[id])) { bad++; console.log('DOES NOT FIT', id, 'after', after); } };
let last = 'nothing'; for (const order of [ids, [...ids].reverse(), ids.flatMap(a => [a, 'possum'])]) for (const id of order) { fits(id, last); last = id; }
console.log(bad ? bad + ' bad' : 'all routes fit, in every order'); process.exit(bad ? 1 : 0);
