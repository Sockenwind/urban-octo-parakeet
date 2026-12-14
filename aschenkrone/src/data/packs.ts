import type { Rng } from '../core/rng';
import type { EnemyTypeId } from './enemies';

// Pack templates: who walks together on a floor (FLOORS[].packs picks them by weight) and who leads as the elite.

export type PackTemplateId = 'aschlinge' | 'graeber' | 'moenche' | 'gemischt' | 'geweihte' | 'kerzen' | 'engel' | 'glocken' | 'chor' | 'wandler' | 'reste' | 'ritter' | 'kern';

export function packMembers(id: PackTemplateId, rng: Rng): EnemyTypeId[] {
  const out: EnemyTypeId[] = [];
  const add = (t: EnemyTypeId, n: number) => {
    for (let i = 0; i < n; i++) out.push(t);
  };
  switch (id) {
    case 'aschlinge':
      add('aschling', rng.int(4, 7));
      break;
    case 'graeber':
      add('salzgraeber', rng.int(2, 3));
      add('aschling', 2);
      break;
    case 'moenche':
      add('kerzenmoench', rng.int(1, 2));
      add('salzgraeber', 2);
      break;
    case 'gemischt':
      add('aschling', 3);
      add('salzgraeber', 1);
      add('kerzenmoench', 1);
      break;
    case 'geweihte':
      add('wachsgeweihter', rng.int(3, 4));
      break;
    case 'kerzen':
      add('kerzenmoench', 2);
      add('wachsgeweihter', 2);
      break;
    case 'engel':
      add('glasengel', rng.int(2, 3));
      add('wachsgeweihter', 2);
      break;
    case 'glocken':
      add('glockentraeger', 1);
      add('wachsgeweihter', rng.int(2, 3));
      break;
    case 'chor':
      add('wachsgeweihter', 2);
      add('glasengel', 1);
      add('glockentraeger', 1);
      add('kerzenmoench', 1);
      break;
    case 'wandler':
      add('leerenwandler', rng.int(3, 4));
      break;
    case 'reste':
      add('sonnenrest', rng.int(3, 4));
      add('gefallener', 1);
      break;
    case 'ritter':
      add('gefallener', 2);
      add('leerenwandler', 1);
      break;
    case 'kern':
      add('gefallener', 1);
      add('leerenwandler', 2);
      add('sonnenrest', 2);
      break;
  }
  return out;
}

/** Which enemy type becomes the elite of a pack. */
export function packLeader(id: PackTemplateId): EnemyTypeId {
  switch (id) {
    case 'aschlinge':
      return 'aschling';
    case 'graeber':
      return 'salzgraeber';
    case 'moenche':
    case 'kerzen':
      return 'kerzenmoench';
    case 'geweihte':
      return 'wachsgeweihter';
    case 'engel':
      return 'glasengel';
    case 'glocken':
    case 'chor':
      return 'glockentraeger';
    case 'wandler':
      return 'leerenwandler';
    case 'reste':
    case 'ritter':
    case 'kern':
      return 'gefallener';
    default:
      return 'salzgraeber';
  }
}
