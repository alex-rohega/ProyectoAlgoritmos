export const INTRO_STORAGE_KEY = 'traveler.intro.seen.v1';
export const ENGINEER_ENTRANCE_TIME = 4.05;
export const SCENE_NAMES = ['La gran entrada', 'La risa del ingeniero', 'La colección', 'El problema del viajero', 'La despedida', 'Comienza la misión'] as const;
export const DIALOGUES: readonly (readonly string[])[] = [
  [],
  ['¡Jajaja! Te traigo un nuevo problema, si es que sos tan listo.'],
  ['Como soy un viajero demasiado frecuente, quiero que resuelvas el problema que tiene mi aerolínea.'],
  [
    'Quiero que resuelvas el Problema del Viajante de Comercio, o como yo le digo: el problema del viajero frecuente.',
    'Imaginá que tengo una lista de ciudades alrededor del mundo y conozco la distancia que existe entre cada una de ellas.',
    'Necesito salir de una ciudad, visitar todos los destinos exactamente una vez y, cuando termine, regresar al mismo lugar desde donde comencé.',
    'Pero aquí viene lo interesante: quiero que encontrés la ruta más corta posible. No tiene sentido gastar una fortuna en combustible si podemos encontrar un recorrido mejor.',
    'Para resolver este problema tendrás dos algoritmos a tu disposición: 2-opt, una heurística reconocida que mejora una ruta inicial intercambiando conexiones, y Kenny Recursive, una heurística recursiva desarrollada para este proyecto. Ambos buscan rutas cortas sin garantizar el óptimo global.',
    'Quiero que compares ambos algoritmos y descubrás cuál ofrece el mejor equilibrio entre la distancia recorrida, el tiempo de ejecución y los recursos computacionales.',
    'No siempre el algoritmo más rápido encuentra la mejor ruta. ¡Demostrame qué tan bueno es tu algoritmo!',
  ],
  ['En lo que vos resolvés eso, andaré en mi avión privado por el mundo para ver si funciona.', '¡Suerte! Y procurá que mi ruta sea más corta que tu explicación.'],
  [],
];
export const SCENE_LEAD = [13.4, 1.1, 4.6, 0.8, 6.8, 12] as const;
export const BOARDING={walkStart:1.4,walkEnd:12.4,stairsStart:13.1,stepDuration:.58,entryStart:17.8,entryEnd:18.7,doorClose:19,end:20.1} as const;
export const ALGORITHM_NAMES = ['2-opt', 'Kenny Recursive'];
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const smooth = (n: number) => { const p = clamp(n); return p * p * (3 - 2 * p); };
export const easeOut = (n: number) => 1 - (1 - clamp(n)) ** 3;
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// These two closed cycles illustrate the same six destinations; they are not solver output.
export const DEMO_CITIES = [
  { name: 'GUA', lon: -90.5, lat: 14.6 }, { name: 'JFK', lon: -73.8, lat: 40.6 },
  { name: 'LHR', lon: -0.5, lat: 51.5 }, { name: 'DXB', lon: 55.4, lat: 25.3 },
  { name: 'SIN', lon: 104, lat: 1.4 }, { name: 'NRT', lon: 140.4, lat: 35.8 },
];
export const DEMO_TOURS = { long: [0, 3, 1, 4, 2, 5, 0], short: [0, 1, 2, 3, 4, 5, 0] };
