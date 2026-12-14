import type { ZoneId } from '../data/floors';

/** Look of the sections of the three acts: colour factors for floor and walls, sky/ground fill light. */
export interface ZoneLook {
  floor: [number, number, number];
  wall: [number, number, number];
  hemi: number;
  ground: number;
  hemiIntensity: number;
}

export const ZONE_LOOK: Record<ZoneId, ZoneLook> = {
  // timbered upper tunnels: warm brown rock (the prototype look)
  stollen: { floor: [1, 0.97, 0.95], wall: [1, 0.97, 0.94], hemi: 0x50467a, ground: 0x0c0a0a, hemiIntensity: 5.5 },
  // salt caverns: pale, cool salt
  kavernen: { floor: [1.08, 1.12, 1.3], wall: [1.3, 1.42, 1.75], hemi: 0x6070a8, ground: 0x0c0d14, hemiIntensity: 6.2 },
  // deep level: dark red-black rock with glut veins
  sohle: { floor: [0.86, 0.7, 0.66], wall: [0.8, 0.6, 0.58], hemi: 0x5a3848, ground: 0x140808, hemiIntensity: 5.2 },
  // act 2, the sunken sun cathedral: cold blue fill light over pale stone, the warmth comes from candles and glut
  vorhalle: { floor: [0.92, 0.92, 0.95], wall: [0.95, 0.95, 1.0], hemi: 0x5a6a9c, ground: 0x0c0c12, hemiIntensity: 5.4 },
  schiff: { floor: [0.84, 0.86, 0.94], wall: [0.86, 0.88, 0.98], hemi: 0x4c5e98, ground: 0x0a0a12, hemiIntensity: 5.6 },
  // the choir: gold-stained by centuries of candle wax
  chor: { floor: [0.98, 0.9, 0.78], wall: [1.0, 0.9, 0.76], hemi: 0x6a5c74, ground: 0x120c08, hemiIntensity: 5.3 },
  // act 3, the core: black glass and cooled slag, the fill light a deep ember red
  schlote: { floor: [0.7, 0.62, 0.66], wall: [0.62, 0.56, 0.64], hemi: 0x5a2c3a, ground: 0x160606, hemiIntensity: 5.2 },
  herz: { floor: [0.78, 0.6, 0.56], wall: [0.7, 0.52, 0.5], hemi: 0x6a2a28, ground: 0x1c0604, hemiIntensity: 5.0 },
};
