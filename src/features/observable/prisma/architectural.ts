import { BufferGeometry, Vector3 } from "three";
import { detail, envelope, polar, swept, TAU } from "./parametric";

/** Gapped articulated iris tiers; the actual apertures remain unfilled. */
function metamaterial(q: number): BufferGeometry[] {
  const seg = detail(q, 8, 14);
  const iris = Array.from({ length: 8 }, (_, tier) => {
    const v = (tier + .5) / 8;
    const rad = .765 * envelope(v, .14, 1.05);
    const center = 2.71 * (v - .5);
    const angle = tier * .55 + .25;
    return swept(Array.from({ length: seg + 1 }, (_, i) => {
      const u = i / seg, a = angle + (u - .5) * TAU * .90;
      // Four shallow, smoothly filleted scallops supply independent highlights at each tier.
      const r = rad * (1 + .061 * Math.cos(a * 4 - tier * .24));
      const y = center + .25*envelope(v)*Math.cos(a-angle) + .08 * (u - .5);
      const w = polar(1, .54, a);
      return { p: polar(r, y, a), w, half: .025 + .050 * Math.sin(Math.PI * u) ** .7, depth: .019 };
    }));
  });
  const spars = Array.from({length:4},(_,i)=>swept(Array.from({length:seg*2+1},(_,j)=>{
    const u=j/(seg*2),r=.07+.62*envelope(u,.05,1.23),a=i*TAU/4+.95*(u-.5);
    return {p:polar(r,2.77*(u-.5),a),w:polar(1,.1,a+.65),half:.016+.034*envelope(u),depth:.017};
  })));
  return spars.concat(iris);
}

/** Sensor-like sweeping ganglia. The branches are closed, separate rods. */
function neuralCore(q: number): BufferGeometry[] {
  const seg = detail(q, 15, 31);
  const tree = Array.from({ length: 6 }, (_, lane) => {
    const a = lane * TAU / 6 + .12;
    const sign = lane % 2 ? -1 : 1;
    return swept(Array.from({ length: seg + 1 }, (_, i) => {
      const u = i / seg, y = sign * (u - .32) * 1.98;
      const r = .14 + .63 * Math.sin(Math.PI * u) ** 1.15;
      const b = a + .53 * Math.sin(Math.PI * u) + .25 * (u - .5);
      return { p: polar(r, y, b), w: polar(1, 0, b), half: .011 + .037 * envelope(u), depth: .012 + .030 * envelope(u) };
    }), true);
  });
  const forks = Array.from({ length: 6 }, (_, lane) => {
    const a0 = lane * TAU / 6 + .12;
    const sign = lane % 2 ? -1 : 1;
    return swept(Array.from({ length: seg + 1 }, (_, i) => {
      const u = i / seg;
      const y = sign * (.14 + .89 * u);
      const v = .49 + .34 * u;
      const f = Math.sin(Math.PI * u);
      const a = a0 + .53 * Math.sin(Math.PI * v) + .25 * (v - .5) + .39 * f;
      const r = .14 + .63 * Math.sin(Math.PI * v) ** 1.15 - .13 * f;
      return { p: polar(r, y, a), w: polar(1, 0, a), half: .009 + .022 * f, depth: .011 + .021 * f };
    }), true);
  });
  return tree.concat(forks);
}

/** Counter-rotating optically separate cages, each occupying its own radius. */
function interference(q: number): BufferGeometry[] {
  const seg = detail(q, 31, 66);
  return Array.from({ length: 8 }, (_, i) => {
    const outer = i < 4;
    const azimuth = (i % 4) * TAU / 4 + (outer ? .15 : .55);
    return swept(Array.from({ length: seg + 1 }, (_, j) => {
      const u = j / seg, f = envelope(u, .08, .81);
      const a = azimuth + (outer ? 1 : -1) * 3.92 * (u - .5) + .1 * Math.sin(TAU * u);
      const radial = (outer ? .76 : .44) * f + (outer ? .045 : .04);
      const y = (outer ? 2.80 : 2.49) * (u - .5);
      const w = polar(1, 0, a + Math.PI / 2);
      return { p: polar(radial, y, a), w, half: (outer ? .086 : .058) * f + .008, depth: outer ? .020 : .014 };
    }));
  });
}

/**
 * Four faceted optical archways and discrete inner lenses. The empty center
 * and fine ribs are topological, not opacity/thin alpha texture.
 */
function genesis(q: number): BufferGeometry[] {
  const axes = [0.24, 1.81, 3.38, 4.95];
  const seg = detail(q, 19, 38);
  const arches = axes.map((phi, k) => swept(Array.from({ length: seg + 1 }, (_, i) => {
    const u = i / seg;
    const f = Math.sin(Math.PI * u);
    const r = .104 + .68 * Math.pow(f, .87);
    const y = 2.78 * (u - .5);
    const bend = .16 * Math.sin(TAU * u) * (k % 2 ? -1 : 1);
    const a = phi + bend;
    const w = polar(1, 0, a + .87);
    return { p: polar(r, y, a), w, half: .052 + .037 * f, depth: .022 + .015 * f };
  })));
  const lenses = [-.73, -.48, -.22, .22, .48, .73].map((y0, k) => {
    const radius = .54 - .12 * Math.abs(y0);
    const p = k * .69;
    return swept(Array.from({ length: seg + 1 }, (_, i) => {
      const u = i / seg, a = p + TAU * .73 * (u - .5);
      const y = y0 + .076 * Math.sin(a - p);
      const w = new Vector3(Math.cos(a), .44, Math.sin(a));
      return { p: polar(radius, y, a), w, half: .040, depth: .014 };
    }));
  });
  return arches.concat(lenses);
}

/** Global catalog indices: iris tiers, neural sensors, interleaved cage, archways. */
export function architectural(index: number, q: number): BufferGeometry[] {
  return [metamaterial, neuralCore, interference, genesis][index - 16]?.(q) ?? [];
}
