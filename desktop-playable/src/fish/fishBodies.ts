import type { SpeciesRecord } from '../data/dataLoader';

export type BodyKey =
  | 'catfish' | 'snakehead' | 'carp' | 'perch' | 'grouper' | 'tuna' | 'jack' | 'billfish' | 'sturgeon' | 'pike'
  | 'eel' | 'featherback' | 'salmon' | 'shark' | 'ray' | 'flatfish' | 'deep' | 'cod' | 'dorado' | 'arapaima' | 'bigmouth';

const GENUS: Record<BodyKey, string> = {
  catfish: 'Pangasianodon Brachyplatystoma Silurus Wallago Pangasius Hemibagrus Bagarius Clarias Kryptopterus Micronema Phractocephalus Pseudoplatystoma Zungaro Bagrus Ictalurus Pylodictis',
  snakehead: 'Channa Amia Hoplias Oxyeleotris Lota Ophiodon Brosme',
  carp: 'Catlocarpio Hampala Probarbus Tor Barbonymus Cirrhinus Cyclocheilichthys Labeo Distichodus Ictiobus Catostomus Cyprinus Ctenopharyngodon Mylopharyngodon Hypophthalmichthys Tinca Abramis Barbus Leuciscus Squalius Rutilus Scardinius Carassius Vimba Chondrostoma Alburnus Chanos Albula',
  perch: 'Micropterus Lates Anabas Boesemania Pristolepis Cichla Centropomus Sciaenops Pogonias Cynoscion Lateolabrax Eleutheronema Polydactylus Mugil Nibea Protonibea Sander Perca Morone Aplodinotus Gymnocephalus Dicentrarchus Argyrosomus Arripis Nemadactylus Pomatomus',
  grouper: 'Epinephelus Plectropomus Variola Cheilinus Sebastes Labrus Polyprion Hexagrammos',
  tuna: 'Thunnus Gymnosarda Scomberomorus Scomber Katsuwonus Acanthocybium Sarda Euthynnus Auxis Elagatis Ruvettus Lepidocybium',
  jack: 'Caranx Trachinotus Scomberoides Seriola Gnathanodon Alectis Nematistius',
  billfish: 'Istiompax Xiphias Makaira Kajikia Istiophorus Tetrapturus',
  sturgeon: 'Acipenser Huso Polyodon',
  pike: 'Esox Boulengerella Sphyraena Atractosteus Lepisosteus',
  eel: 'Mastacembelus Anguilla Conger Trichiurus',
  featherback: 'Chitala Notopterus Scleropages Osteoglossum',
  salmon: 'Oncorhynchus Salminus Brycon Hydrocynus Hydrolycus Megalops Elops Salmo Salvelinus Hucho Parahucho Thymallus Stenodus Coregonus Brachymystax Prosopium',
  shark: 'Somniosus Lamna Isurus Galeocerdo Sphyrna Carcharhinus Rachycentron',
  ray: 'Dipturus',
  flatfish: 'Hippoglossus Scophthalmus Pleuronectes Paralichthys',
  deep: 'Osphronemus Datnioides Colossoma Piaractus Serrasalmus Pygocentrus Lutjanus Acanthopagrus Scatophagus Siganus Aprion Lethrinus Etelis Pristipomoides Diagramma Pomoxis Lepomis Pagrus Chrysophrys Beryx Mola',
  cod: 'Gadus Pollachius Molva Melanogrammus Merluccius Trisopterus Anarhichas Anoplopoma',
  dorado: 'Coryphaena',
  arapaima: 'Arapaima',
  bigmouth: 'Lophius Platycephalus'
};

const BY_GENUS = new Map<string, BodyKey>();
for (const k of Object.keys(GENUS) as BodyKey[]) for (const g of GENUS[k].split(' ')) BY_GENUS.set(g, k);

export const BODY_KEYS = Object.keys(GENUS) as BodyKey[];
export const genusOf = (sp: SpeciesRecord) => sp.scientificName.split(' ')[0];
export const hasExplicitBody = (sp: SpeciesRecord) => BY_GENUS.has(genusOf(sp));
export const bodyOf = (sp: SpeciesRecord): BodyKey => BY_GENUS.get(genusOf(sp)) ?? 'perch';

/** Trạm cắt thân: [t (0 mõm → 1 gốc đuôi), lưng, bụng, nửa bề ngang], tính theo chiều dài thân = 1. */
type Station = [number, number, number, number];
export interface FinDef {
  kind: 'dorsal' | 'anal' | 'pectoral' | 'pelvic';
  t0: number; t1: number;      // chân vây trên thân
  h: number;                   // cao
  sweep: number;               // ngả về sau
  shape?: 'sail' | 'spiny' | 'lobe' | 'sickle';
}
export interface BodyDef {
  st: Station[];
  fins: FinDef[];
  tail: { h: number; len: number; fork: number; lower?: number };
  eye: [number, number, number]; // t, cao (−1..1), bán kính
  barbels?: number;
  bill?: number;
  hammer?: boolean;
  swim: { amp: number; body: number; waves: number; flap?: number }; // body: 0 chỉ đuôi lắc, 1 cả thân uốn
  roll?: number; // cá bẹt nằm nghiêng
}

const D = (t0: number, t1: number, h: number, sweep = 0.05, shape: FinDef['shape'] = 'lobe'): FinDef => ({ kind: 'dorsal', t0, t1, h, sweep, shape });
const A = (t0: number, t1: number, h: number, sweep = 0.05, shape: FinDef['shape'] = 'lobe'): FinDef => ({ kind: 'anal', t0, t1, h, sweep, shape });
const P = (t: number, h: number, sweep = 0.08): FinDef => ({ kind: 'pectoral', t0: t, t1: t + 0.05, h, sweep });
const V = (t: number, h: number, sweep = 0.05): FinDef => ({ kind: 'pelvic', t0: t, t1: t + 0.05, h, sweep });

export const BODIES: Record<BodyKey, BodyDef> = {
  catfish: {
    st: [[0, 0.018, -0.022, 0.045], [0.06, 0.055, -0.05, 0.082], [0.2, 0.1, -0.09, 0.1], [0.38, 0.108, -0.115, 0.085], [0.62, 0.08, -0.085, 0.05], [0.85, 0.045, -0.045, 0.024], [1, 0.032, -0.032, 0.012]],
    fins: [D(0.3, 0.38, 0.12, 0.06, 'sickle'), D(0.8, 0.86, 0.035, 0.05), A(0.58, 0.86, 0.075, 0.04), P(0.2, 0.12), V(0.5, 0.06)],
    tail: { h: 0.13, len: 0.17, fork: 0.6 }, eye: [0.1, 0.25, 0.011], barbels: 4, swim: { amp: 0.055, body: 0.45, waves: 0.8 }
  },
  snakehead: {
    st: [[0, 0.012, -0.018, 0.035], [0.08, 0.045, -0.045, 0.058], [0.25, 0.07, -0.07, 0.066], [0.5, 0.072, -0.075, 0.056], [0.75, 0.06, -0.06, 0.038], [0.92, 0.042, -0.042, 0.02], [1, 0.036, -0.036, 0.012]],
    fins: [D(0.3, 0.94, 0.06, 0.03), A(0.5, 0.94, 0.05, 0.03), P(0.26, 0.09), V(0.3, 0.05)],
    tail: { h: 0.075, len: 0.14, fork: -0.35 }, eye: [0.085, 0.4, 0.011], swim: { amp: 0.06, body: 0.7, waves: 1 }
  },
  carp: {
    st: [[0, 0.012, -0.02, 0.022], [0.07, 0.06, -0.05, 0.05], [0.22, 0.125, -0.1, 0.075], [0.4, 0.15, -0.125, 0.08], [0.62, 0.115, -0.1, 0.055], [0.84, 0.06, -0.055, 0.026], [1, 0.05, -0.045, 0.012]],
    fins: [D(0.38, 0.66, 0.085, 0.05), A(0.7, 0.8, 0.075, 0.05), P(0.24, 0.1), V(0.46, 0.085)],
    tail: { h: 0.15, len: 0.18, fork: 0.55 }, eye: [0.1, 0.25, 0.013], swim: { amp: 0.05, body: 0.3, waves: 0.75 }
  },
  perch: {
    st: [[0, 0.012, -0.022, 0.025], [0.1, 0.055, -0.06, 0.055], [0.26, 0.12, -0.1, 0.072], [0.42, 0.135, -0.11, 0.07], [0.66, 0.095, -0.085, 0.046], [0.86, 0.05, -0.048, 0.022], [1, 0.045, -0.042, 0.012]],
    fins: [D(0.3, 0.54, 0.085, 0.03, 'spiny'), D(0.56, 0.78, 0.075, 0.05), A(0.62, 0.78, 0.075, 0.05), P(0.28, 0.1), V(0.33, 0.08)],
    tail: { h: 0.125, len: 0.16, fork: 0.12 }, eye: [0.13, 0.42, 0.017], swim: { amp: 0.05, body: 0.3, waves: 0.75 }
  },
  grouper: {
    st: [[0, 0.015, -0.035, 0.035], [0.1, 0.07, -0.08, 0.075], [0.26, 0.14, -0.125, 0.1], [0.44, 0.155, -0.135, 0.098], [0.68, 0.115, -0.1, 0.062], [0.87, 0.066, -0.06, 0.03], [1, 0.058, -0.055, 0.016]],
    fins: [D(0.28, 0.56, 0.08, 0.03, 'spiny'), D(0.56, 0.84, 0.09, 0.05), A(0.64, 0.82, 0.085, 0.05), P(0.3, 0.12), V(0.33, 0.09)],
    tail: { h: 0.11, len: 0.14, fork: -0.4 }, eye: [0.14, 0.5, 0.015], swim: { amp: 0.045, body: 0.25, waves: 0.7 }
  },
  tuna: {
    st: [[0, 0.006, -0.008, 0.008], [0.1, 0.06, -0.06, 0.05], [0.28, 0.115, -0.115, 0.088], [0.45, 0.125, -0.125, 0.09], [0.68, 0.078, -0.078, 0.052], [0.88, 0.026, -0.026, 0.02], [1, 0.012, -0.012, 0.014]],
    fins: [D(0.3, 0.5, 0.075, 0.07, 'spiny'), D(0.55, 0.62, 0.12, 0.13, 'sickle'), A(0.6, 0.67, 0.12, 0.13, 'sickle'), P(0.28, 0.16, 0.16), V(0.32, 0.05), D(0.7, 0.92, 0.018, 0.03, 'spiny'), A(0.72, 0.92, 0.018, 0.03, 'spiny')],
    tail: { h: 0.17, len: 0.13, fork: 0.85 }, eye: [0.09, 0.15, 0.014], swim: { amp: 0.04, body: 0.05, waves: 0.55 }
  },
  jack: {
    st: [[0, 0.02, -0.02, 0.018], [0.07, 0.09, -0.06, 0.042], [0.24, 0.165, -0.125, 0.064], [0.42, 0.17, -0.15, 0.066], [0.66, 0.1, -0.1, 0.04], [0.88, 0.03, -0.03, 0.02], [1, 0.02, -0.02, 0.012]],
    fins: [D(0.32, 0.44, 0.06, 0.05, 'spiny'), D(0.46, 0.86, 0.1, 0.1, 'sickle'), A(0.52, 0.86, 0.095, 0.1, 'sickle'), P(0.28, 0.18, 0.15), V(0.33, 0.06)],
    tail: { h: 0.17, len: 0.16, fork: 0.8 }, eye: [0.12, 0.3, 0.018], swim: { amp: 0.045, body: 0.08, waves: 0.55 }
  },
  billfish: {
    st: [[0, 0.01, -0.012, 0.012], [0.08, 0.05, -0.045, 0.034], [0.24, 0.09, -0.085, 0.055], [0.42, 0.085, -0.09, 0.055], [0.68, 0.055, -0.058, 0.034], [0.9, 0.022, -0.022, 0.015], [1, 0.014, -0.014, 0.012]],
    fins: [D(0.16, 0.7, 0.16, 0.05, 'sail'), D(0.84, 0.9, 0.03, 0.04), A(0.66, 0.76, 0.075, 0.09, 'sickle'), P(0.26, 0.14, 0.14), V(0.28, 0.12, 0.12)],
    tail: { h: 0.19, len: 0.14, fork: 0.88 }, eye: [0.08, 0.2, 0.013], bill: 0.24, swim: { amp: 0.04, body: 0.1, waves: 0.55 }
  },
  sturgeon: {
    st: [[0, 0.006, -0.01, 0.012], [0.08, 0.028, -0.024, 0.036], [0.2, 0.062, -0.05, 0.058], [0.38, 0.075, -0.062, 0.062], [0.64, 0.052, -0.046, 0.04], [0.88, 0.028, -0.025, 0.02], [1, 0.02, -0.018, 0.01]],
    fins: [D(0.76, 0.85, 0.065, 0.06, 'sickle'), A(0.8, 0.87, 0.055, 0.06, 'sickle'), P(0.22, 0.11, 0.1), V(0.68, 0.055)],
    tail: { h: 0.14, len: 0.2, fork: 0.7, lower: 0.5 }, eye: [0.12, 0.35, 0.007], barbels: 2, swim: { amp: 0.055, body: 0.5, waves: 0.9 }
  },
  pike: {
    st: [[0, 0.006, -0.01, 0.02], [0.1, 0.022, -0.026, 0.03], [0.22, 0.05, -0.052, 0.042], [0.46, 0.064, -0.066, 0.05], [0.7, 0.056, -0.056, 0.038], [0.88, 0.032, -0.032, 0.02], [1, 0.026, -0.026, 0.011]],
    fins: [D(0.74, 0.88, 0.075, 0.06), A(0.75, 0.88, 0.07, 0.06), P(0.24, 0.065), V(0.52, 0.06)],
    tail: { h: 0.1, len: 0.14, fork: 0.5 }, eye: [0.14, 0.62, 0.01], swim: { amp: 0.045, body: 0.35, waves: 0.8 }
  },
  eel: {
    st: [[0, 0.005, -0.006, 0.008], [0.06, 0.02, -0.02, 0.018], [0.2, 0.033, -0.033, 0.026], [0.5, 0.036, -0.036, 0.026], [0.78, 0.026, -0.026, 0.017], [0.94, 0.012, -0.012, 0.008], [1, 0.005, -0.005, 0.004]],
    fins: [D(0.22, 0.99, 0.022, 0.015), A(0.45, 0.99, 0.02, 0.015), P(0.15, 0.03)],
    tail: { h: 0.02, len: 0.05, fork: -0.6 }, eye: [0.05, 0.45, 0.005], swim: { amp: 0.07, body: 1, waves: 1.6 }
  },
  featherback: {
    st: [[0, 0.012, -0.015, 0.014], [0.08, 0.04, -0.05, 0.03], [0.24, 0.115, -0.1, 0.044], [0.4, 0.12, -0.115, 0.042], [0.65, 0.07, -0.08, 0.026], [0.88, 0.028, -0.034, 0.012], [1, 0.012, -0.014, 0.005]],
    fins: [D(0.46, 0.5, 0.06, 0.05), A(0.36, 0.99, 0.065, 0.02), P(0.24, 0.07)],
    tail: { h: 0.03, len: 0.05, fork: -0.6 }, eye: [0.07, 0.35, 0.011], swim: { amp: 0.045, body: 0.6, waves: 1 }
  },
  salmon: {
    st: [[0, 0.01, -0.016, 0.018], [0.09, 0.05, -0.046, 0.042], [0.26, 0.09, -0.085, 0.06], [0.46, 0.1, -0.1, 0.062], [0.7, 0.072, -0.07, 0.04], [0.88, 0.042, -0.04, 0.02], [1, 0.036, -0.035, 0.012]],
    fins: [D(0.44, 0.58, 0.08, 0.05), D(0.82, 0.86, 0.03, 0.04), A(0.72, 0.82, 0.065, 0.05), P(0.24, 0.085), V(0.54, 0.06)],
    tail: { h: 0.12, len: 0.15, fork: 0.35 }, eye: [0.1, 0.3, 0.012], swim: { amp: 0.05, body: 0.28, waves: 0.75 }
  },
  shark: {
    st: [[0, 0.008, -0.004, 0.012], [0.1, 0.045, -0.035, 0.05], [0.28, 0.085, -0.075, 0.075], [0.44, 0.088, -0.08, 0.072], [0.68, 0.05, -0.045, 0.036], [0.9, 0.022, -0.02, 0.016], [1, 0.018, -0.016, 0.01]],
    fins: [D(0.36, 0.48, 0.12, 0.09, 'sickle'), D(0.8, 0.85, 0.03, 0.04, 'sickle'), A(0.82, 0.87, 0.03, 0.04, 'sickle'), P(0.3, 0.19, 0.12), V(0.66, 0.05)],
    tail: { h: 0.2, len: 0.17, fork: 0.75, lower: 0.6 }, eye: [0.1, 0.25, 0.008], swim: { amp: 0.055, body: 0.35, waves: 0.75 }
  },
  ray: {
    st: [[0, 0.004, -0.004, 0.02], [0.12, 0.02, -0.014, 0.17], [0.3, 0.036, -0.02, 0.36], [0.44, 0.034, -0.02, 0.42], [0.58, 0.022, -0.014, 0.2], [0.68, 0.012, -0.01, 0.03], [1, 0.005, -0.005, 0.006]],
    fins: [D(0.9, 0.95, 0.03, 0.02)], tail: { h: 0.01, len: 0.03, fork: 0 }, eye: [0.18, 1, 0.009], swim: { amp: 0.02, body: 0.3, waves: 0.8, flap: 0.11 }
  },
  flatfish: {
    st: [[0, 0.02, -0.02, 0.014], [0.1, 0.1, -0.09, 0.024], [0.3, 0.2, -0.2, 0.034], [0.5, 0.215, -0.215, 0.034], [0.72, 0.13, -0.13, 0.024], [0.9, 0.045, -0.045, 0.014], [1, 0.035, -0.035, 0.009]],
    fins: [D(0.1, 0.92, 0.06, 0.02), A(0.22, 0.92, 0.06, 0.02), P(0.28, 0.06)],
    tail: { h: 0.075, len: 0.13, fork: -0.4 }, eye: [0.09, 0.35, 0.013], swim: { amp: 0.05, body: 0.6, waves: 0.95 }, roll: Math.PI / 2
  },
  deep: {
    st: [[0, 0.018, -0.018, 0.018], [0.08, 0.075, -0.06, 0.044], [0.24, 0.175, -0.13, 0.066], [0.42, 0.2, -0.165, 0.068], [0.66, 0.135, -0.12, 0.044], [0.86, 0.055, -0.052, 0.022], [1, 0.045, -0.042, 0.012]],
    fins: [D(0.28, 0.6, 0.075, 0.03, 'spiny'), D(0.6, 0.82, 0.07, 0.05), A(0.6, 0.82, 0.08, 0.05), P(0.28, 0.13), V(0.34, 0.09)],
    tail: { h: 0.15, len: 0.16, fork: 0.4 }, eye: [0.12, 0.35, 0.019], swim: { amp: 0.045, body: 0.18, waves: 0.65 }
  },
  cod: {
    st: [[0, 0.012, -0.022, 0.024], [0.1, 0.06, -0.06, 0.056], [0.26, 0.095, -0.1, 0.07], [0.42, 0.095, -0.1, 0.065], [0.66, 0.06, -0.058, 0.038], [0.88, 0.028, -0.027, 0.018], [1, 0.024, -0.023, 0.011]],
    fins: [D(0.27, 0.42, 0.085, 0.05), D(0.45, 0.65, 0.065, 0.05), D(0.68, 0.86, 0.055, 0.04), A(0.46, 0.64, 0.065, 0.05), A(0.67, 0.85, 0.05, 0.04), P(0.26, 0.09), V(0.22, 0.06)],
    tail: { h: 0.09, len: 0.12, fork: 0.05 }, eye: [0.12, 0.4, 0.014], barbels: 1, swim: { amp: 0.05, body: 0.4, waves: 0.8 }
  },
  dorado: {
    st: [[0, 0.03, -0.02, 0.016], [0.05, 0.12, -0.05, 0.03], [0.18, 0.15, -0.085, 0.044], [0.4, 0.115, -0.09, 0.044], [0.68, 0.068, -0.062, 0.028], [0.9, 0.028, -0.028, 0.014], [1, 0.02, -0.02, 0.01]],
    fins: [D(0.08, 0.92, 0.085, 0.03, 'sail'), A(0.5, 0.92, 0.05, 0.03), P(0.22, 0.12, 0.12), V(0.25, 0.09, 0.08)],
    tail: { h: 0.19, len: 0.19, fork: 0.85 }, eye: [0.09, 0.0, 0.012], swim: { amp: 0.05, body: 0.3, waves: 0.75 }
  },
  arapaima: {
    st: [[0, 0.01, -0.02, 0.026], [0.09, 0.04, -0.045, 0.045], [0.25, 0.075, -0.075, 0.062], [0.5, 0.085, -0.085, 0.062], [0.76, 0.068, -0.066, 0.042], [0.93, 0.036, -0.036, 0.02], [1, 0.026, -0.026, 0.011]],
    fins: [D(0.68, 0.96, 0.075, 0.05), A(0.7, 0.96, 0.075, 0.05), P(0.18, 0.09), V(0.55, 0.05)],
    tail: { h: 0.06, len: 0.09, fork: -0.6 }, eye: [0.08, 0.4, 0.009], swim: { amp: 0.055, body: 0.6, waves: 0.95 }
  },
  bigmouth: {
    st: [[0, 0.015, -0.02, 0.06], [0.08, 0.035, -0.04, 0.13], [0.24, 0.055, -0.045, 0.16], [0.4, 0.05, -0.045, 0.11], [0.64, 0.035, -0.035, 0.05], [0.88, 0.022, -0.022, 0.022], [1, 0.018, -0.018, 0.012]],
    fins: [D(0.42, 0.54, 0.06, 0.03, 'spiny'), D(0.6, 0.86, 0.05, 0.04), A(0.62, 0.86, 0.045, 0.04), P(0.3, 0.12), V(0.26, 0.05)],
    tail: { h: 0.075, len: 0.13, fork: -0.3 }, eye: [0.1, 0.8, 0.013], swim: { amp: 0.05, body: 0.35, waves: 0.8 }
  }
};

/** Hoa văn: 0 trơn, 1 sọc đứng, 2 đốm sẫm, 3 sọc dọc thân, 4 loang, 5 nhiều sọc ngang, 6 đốm sáng, 7 đốm tròn trên thân. */
export interface FishLook { top: number; side: number; belly: number; mark: number; pattern: number; freq: number; strength: number }

const L = (top: number, side: number, belly: number, mark: number, pattern = 0, freq = 8, strength = 0.7): FishLook => ({ top, side, belly, mark, pattern, freq, strength });

const LOOK_BODY: Record<BodyKey, FishLook> = {
  catfish: L(0x3d4650, 0x7d8890, 0xdfe0da, 0x20262b), snakehead: L(0x2f3322, 0x6a6646, 0xcfc7a6, 0x15170f, 4, 7, 0.8),
  carp: L(0x5a5228, 0xa89556, 0xe8dcb0, 0x3b3418), perch: L(0x4a5748, 0x9fa99a, 0xe9ebe2, 0x2a3328, 1, 6, 0.35),
  grouper: L(0x4d3c2e, 0x87705a, 0xc9b79f, 0x2b1f17, 4, 9, 0.6), tuna: L(0x15294a, 0x8fa5b5, 0xeef2f3, 0x0d1a30),
  jack: L(0x4d6470, 0xb9c4c6, 0xf0f2ee, 0x2a363c), billfish: L(0x12264f, 0x6d8dac, 0xe9eef0, 0x2b62a8, 1, 14, 0.5),
  sturgeon: L(0x3f423c, 0x7f8078, 0xe4e0d2, 0xd8d3c0, 6, 16, 0.35), pike: L(0x3a4a26, 0x74803f, 0xe5e2c2, 0xd9d998, 6, 18, 0.7),
  eel: L(0x35331f, 0x716a42, 0xd6cda4, 0x1c1b10), featherback: L(0x5d6468, 0xc2c8c8, 0xeceeea, 0x23282a),
  salmon: L(0x3c5058, 0xb3bcbc, 0xf1f1ea, 0x20292c, 2, 22, 0.6), shark: L(0x43505b, 0x72808b, 0xe9ecec, 0x2a333a),
  ray: L(0x6b5a44, 0x7d6b52, 0xefeade, 0x3f3426, 2, 14, 0.5), flatfish: L(0x5e4e36, 0x75634a, 0x8d7a5c, 0xb98a4a, 2, 12, 0.6),
  deep: L(0x5b4a44, 0xa79487, 0xe6dcd0, 0x352a26), cod: L(0x5a5434, 0x968c60, 0xeae5cf, 0x3c3820, 2, 20, 0.5),
  dorado: L(0x12806a, 0xd8c22e, 0xf5ec9a, 0x1b57a8, 2, 22, 0.6), arapaima: L(0x39423c, 0x77786a, 0xc9b9a4, 0xa8322a, 1, 12, 0.25),
  bigmouth: L(0x54452f, 0x6e5c42, 0xd8cdb4, 0x32281a, 4, 10, 0.8)
};
const LOOK_GENUS: Record<string, FishLook> = {
  Pangasianodon: L(0x4a5560, 0xa3adb3, 0xf2f2ee, 0x38424a), Pangasius: L(0x3b4a5a, 0xaab6bd, 0xf4f4ef, 0x2c3843),
  Phractocephalus: L(0x33352f, 0x4c4a40, 0xf4ecd6, 0xe5dcc0, 3, 1, 0.9), Hemibagrus: L(0x4c4a3c, 0x8d8a72, 0xe6e1cc, 0xb0452c),
  Clarias: L(0x2c2f2a, 0x55584a, 0xc9c4a4, 0x16180f, 4, 9, 0.5), Pseudoplatystoma: L(0x4e5357, 0x9aa0a0, 0xf0f0ea, 0x1d2022, 1, 12, 0.85),
  Bagarius: L(0x4b4133, 0x7a6c56, 0xc8bba0, 0x201a13, 4, 5, 0.9), Wallago: L(0x59636a, 0xaab2b4, 0xededE8, 0x3d464b),
  Catlocarpio: L(0x3a3f42, 0x7b8080, 0xd8c8b8, 0x9a4b3a), Probarbus: L(0x6a5c30, 0xc9b56a, 0xeee3b8, 0x2b2513, 5, 7, 0.8),
  Barbonymus: L(0x6d7a70, 0xc9d0c8, 0xf2f3ee, 0xc24a2f), Tor: L(0x5d5228, 0xbd9c45, 0xeadbA8, 0x3a3216), Tinca: L(0x323d1e, 0x6d7634, 0xb9a85a, 0x20280f),
  Carassius: L(0x7a4a16, 0xc78a32, 0xecd08e, 0x4b2c0c), Hypophthalmichthys: L(0x59646a, 0xb9c2c4, 0xf1f2ef, 0x3a4347), Ctenopharyngodon: L(0x55583a, 0xa9a77a, 0xe9e5cd, 0x33351f),
  Hampala: L(0x5a6250, 0xb9bda6, 0xeeeedf, 0x1b1e16, 1, 2, 0.9), Datnioides: L(0x9a7a22, 0xd9b545, 0xeed98e, 0x171308, 1, 5, 0.95),
  Osphronemus: L(0x4b3a36, 0x9a7f76, 0xd9bfae, 0x2b201d), Scleropages: L(0x5c5a30, 0xc9b052, 0xeadfa8, 0xa5562a), Chitala: L(0x5a6266, 0xc3c9c8, 0xeff0ec, 0x14181a, 7, 6, 0.95),
  Lates: L(0x4b5f62, 0xb7c2bf, 0xf0f1ea, 0x2e3c3e), Cichla: L(0x5a6420, 0xc3a92c, 0xf0d98a, 0x161a08, 1, 3, 0.9), Perca: L(0x3f5122, 0x93993f, 0xe9e5bd, 0x1b230e, 1, 6, 0.9),
  Micropterus: L(0x35452a, 0x7c8a55, 0xe8e7cf, 0x1a2412, 3, 1, 0.75), Sciaenops: L(0x8a4a2a, 0xc98658, 0xf0e2cf, 0x120c08, 7, 3, 0.9), Morone: L(0x4a5a5e, 0xc3cbc9, 0xf2f3ee, 0x20282a, 5, 7, 0.75),
  Plectropomus: L(0xa8321c, 0xd0502c, 0xeba382, 0x2f6fd0, 6, 26, 0.8), Variola: L(0x9e2a34, 0xcf4a48, 0xeda080, 0xe8b7e0, 6, 22, 0.7), Sebastes: L(0xb0431c, 0xd97433, 0xf2c9a0, 0x7a2a10),
  Cheilinus: L(0x1f5f6e, 0x3e93a0, 0x86c4b8, 0x123a4a, 4, 14, 0.5), Lutjanus: L(0x9a2f28, 0xc95a48, 0xf0c3b0, 0x5d1a18), Etelis: L(0xb52a30, 0xda5a52, 0xf5cdc2, 0x7a1a20),
  Pagrus: L(0xb06a62, 0xe2b0a4, 0xf7ebe4, 0x4a8fd0, 6, 20, 0.6), Chrysophrys: L(0xb0605c, 0xe0a8a0, 0xf6e8e2, 0x4a8fd0, 6, 20, 0.6), Beryx: L(0xb81e22, 0xdc4038, 0xf0a498, 0x7a1014),
  Pygocentrus: L(0x3b4246, 0x7a8284, 0xc93a22, 0x1c2022, 2, 20, 0.5), Colossoma: L(0x35382e, 0x6b6c56, 0x23241d, 0x1a1b14), Piaractus: L(0x4a5256, 0x8d9698, 0xd8703a, 0x2a2f31),
  Gnathanodon: L(0xb39a1e, 0xe0c83c, 0xf5ecb0, 0x1a1a10, 1, 8, 0.85), Elagatis: L(0x1f4f86, 0x4fa0c4, 0xf0f3ee, 0xe3c83a, 5, 3, 0.9), Seriola: L(0x3a5c70, 0xb0bdb8, 0xf2f2ea, 0xd9b63a, 3, 1, 0.8),
  Acanthocybium: L(0x14304f, 0x6e93ac, 0xeaeff0, 0x1c4f8a, 1, 18, 0.7), Katsuwonus: L(0x1a2c50, 0x9fb0bc, 0xf0f2f2, 0x26374f, 5, 5, 0.6), Scomberomorus: L(0x26465c, 0xa9bac2, 0xf1f3f2, 0x2c4d62, 1, 20, 0.55),
  Oncorhynchus: L(0x44605a, 0xb9bdb4, 0xf2efe8, 0xc7566a, 3, 1, 0.55), Salmo: L(0x5a4a26, 0xb39654, 0xf0e4c0, 0x3a1c12, 2, 18, 0.8), Salvelinus: L(0x3c4a3c, 0x7f8a72, 0xe0935a, 0xf0dcae, 6, 18, 0.7), Salminus: L(0x9a6a14, 0xe0aa30, 0xf4dc92, 0x5a3608, 5, 9, 0.4),
  Megalops: L(0x4c6270, 0xc9d2d3, 0xf5f6f4, 0x32444f), Galeocerdo: L(0x4a5a5c, 0x7e8c8c, 0xeceee9, 0x28343a, 1, 14, 0.6), Mastacembelus: L(0x5a4526, 0xa3824c, 0xe2cd98, 0x2a1d0c, 4, 14, 0.85), Trichiurus: L(0x9aa6b0, 0xd9dfe2, 0xf2f4f4, 0x7e8a94),
  Lepisosteus: L(0x4d5230, 0x939468, 0xeae6cc, 0x20230f, 2, 16, 0.6), Sphyraena: L(0x47565c, 0xb9c3c4, 0xf4f5f2, 0x28343a, 1, 18, 0.45), Anabas: L(0x4a4d2a, 0x8a8550, 0xd9cc98, 0x20210f, 1, 9, 0.4), Oxyeleotris: L(0x4a3524, 0x86684a, 0xcab48f, 0x22160d, 4, 8, 0.9)
};
const LOOK_SPECIES: Record<string, FishLook> = {
  'Channa micropeltes': L(0x1c2430, 0x54606a, 0xe6e2da, 0x0c1016, 3, 1, 0.95),
  'Channa marulius': L(0x3a3f2c, 0x84805a, 0xd8cfae, 0x0e100a, 7, 7, 0.85)
};

/** Tính trên từng loài để hai loài cùng chi vẫn khác nhau một chút. */
export function lookOf(sp: SpeciesRecord): FishLook {
  const base = LOOK_SPECIES[sp.scientificName] ?? LOOK_GENUS[genusOf(sp)] ?? LOOK_BODY[bodyOf(sp)];
  return base;
}
export function hash01(s: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
