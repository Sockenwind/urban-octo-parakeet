import type { ZoneId } from '../data/floors';

/** Look of the three sections of Act 1: colour factors for floor and walls, sky/ground fill light. */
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
};
