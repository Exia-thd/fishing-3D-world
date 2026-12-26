// Generates Assets/Resources/Data/fish_species_250.json (252 real species)
// and Assets/Resources/Data/100_maps_manifest.csv (100 real-world maps across 12 Master Biomes).
import fs from 'fs';
import path from 'path';

const OUT_DIR = path.resolve('e:/GameDEV/fishing-3D-world/Assets/Resources/Data');
fs.mkdirSync(OUT_DIR, { recursive: true });

// 15 Flagship IGFA Species from the Master Plan (Pages 18-22 & 41)
const FLAGSHIP_SPECIES = [
  {
    id: 'SP_001', scientificName: 'Pangasianodon gigas', commonNameEN: 'Mekong Giant Catfish', commonNameVI: 'Cá Tra Dầu',
    habitat: 'Warmwater', biomes: ['SEAsiaMekong'], tempMinC: 25, tempMaxC: 30, minDO: 4.0, depthMinM: 3, depthMaxM: 25,
    salinityMinPPT: 0, salinityMaxPPT: 0.5, hasSwimBladder: true, maxIGFAWeightKg: 118.0, naturalMaxWeightKg: 293.0,
    allometryA: 0.0092, allometryB: 3.04, rareMorphs: { albino: 0.002, melanistic: 0.001, xanthic: 0.0015 },
    sensory: { vision: 0.45, lateralLine: 0.90, olfaction: 0.95 },
    preferredLures: ['GroundbaitFeeder', 'LiveBait', 'SurfSinker'], fightArchetype: 'BottomRoller',
    igfaNote: '118 kg / 260 lb (IGFA Rod, Thailand 2010); 293 kg Mekong net record 2005'
  },
  {
    id: 'SP_002', scientificName: 'Catlocarpio siamensis', commonNameEN: 'Siamese Giant Barb', commonNameVI: 'Cá Hô',
    habitat: 'Warmwater', biomes: ['SEAsiaMekong'], tempMinC: 25, tempMaxC: 30, minDO: 4.2, depthMinM: 2, depthMaxM: 18,
    salinityMinPPT: 0, salinityMaxPPT: 0.5, hasSwimBladder: true, maxIGFAWeightKg: 61.0, naturalMaxWeightKg: 249.5,
    allometryA: 0.0145, allometryB: 3.02, rareMorphs: { albino: 0.0015, melanistic: 0.001, xanthic: 0.003 },
    sensory: { vision: 0.65, lateralLine: 0.85, olfaction: 0.92 },
    preferredLures: ['GroundbaitFeeder', 'SurfSinker', 'LiveBait'], fightArchetype: 'BottomRoller',
    igfaNote: '61 kg IGFA Palm Tree Lagoon; up to ~249.5 kg / 550 lb natural record'
  },
  {
    id: 'SP_003', scientificName: 'Channa marulioides', commonNameEN: 'Emperor Snakehead', commonNameVI: 'Cá Lóc Hoàng Đế',
    habitat: 'Warmwater', biomes: ['SEAsiaMekong', 'MangroveEstuary'], tempMinC: 24, tempMaxC: 31, minDO: 2.5, depthMinM: 0.3, depthMaxM: 4,
    salinityMinPPT: 0, salinityMaxPPT: 1.0, hasSwimBladder: true, maxIGFAWeightKg: 5.15, naturalMaxWeightKg: 8.5,
    allometryA: 0.0088, allometryB: 3.01, rareMorphs: { albino: 0.002, melanistic: 0.004, xanthic: 0.005 },
    sensory: { vision: 0.92, lateralLine: 0.90, olfaction: 0.55 },
    preferredLures: ['HollowBodyFrog', 'Popper', 'Buzzbait', 'WalkingBait'], fightArchetype: 'CoverSnagger',
    igfaNote: '5.15 kg Palm Tree Lagoon record; explosive topwater frog ambush predator'
  },
  {
    id: 'SP_004', scientificName: 'Channa micropeltes', commonNameEN: 'Giant Snakehead', commonNameVI: 'Cá Lóc Bông',
    habitat: 'Warmwater', biomes: ['SEAsiaMekong'], tempMinC: 25, tempMaxC: 32, minDO: 2.8, depthMinM: 0.4, depthMaxM: 6,
    salinityMinPPT: 0, salinityMaxPPT: 0.5, hasSwimBladder: true, maxIGFAWeightKg: 13.5, naturalMaxWeightKg: 20.0,
    allometryA: 0.0095, allometryB: 3.05, rareMorphs: { albino: 0.002, melanistic: 0.003, xanthic: 0.002 },
    sensory: { vision: 0.95, lateralLine: 0.88, olfaction: 0.50 },
    preferredLures: ['HollowBodyFrog', 'Buzzbait', 'LippedCrankbait', 'Popper'], fightArchetype: 'CoverSnagger',
    igfaNote: 'Apex tropical freshwater predator in Tri An & Mekong reservoirs'
  },
  {
    id: 'SP_005', scientificName: 'Arapaima gigas', commonNameEN: 'Arapaima', commonNameVI: 'Cá Hải Tượng Long',
    habitat: 'Warmwater', biomes: ['AmazonCongo', 'SEAsiaMekong'], tempMinC: 25, tempMaxC: 30, minDO: 2.0, depthMinM: 0.5, depthMaxM: 12,
    salinityMinPPT: 0, salinityMaxPPT: 0.5, hasSwimBladder: true, maxIGFAWeightKg: 130.0, naturalMaxWeightKg: 240.0,
    allometryA: 0.0079, allometryB: 3.06, rareMorphs: { albino: 0.001, melanistic: 0.002, xanthic: 0.002 },
    sensory: { vision: 0.80, lateralLine: 0.92, olfaction: 0.70 },
    preferredLures: ['LiveBait', 'Popper', 'Jerkbait', 'Streamer'], fightArchetype: 'HeadshakeJumper',
    igfaNote: '130 kg IGFA record; periodic surface air-breathing roll gives sight-casting cue'
  },
  {
    id: 'SP_006', scientificName: 'Brachyplatystoma filamentosum', commonNameEN: 'Piraiba Giant Catfish', commonNameVI: 'Cá Trê Khổng Lồ Piraiba',
    habitat: 'Warmwater', biomes: ['AmazonCongo'], tempMinC: 24, tempMaxC: 29, minDO: 4.5, depthMinM: 6, depthMaxM: 35,
    salinityMinPPT: 0, salinityMaxPPT: 1.0, hasSwimBladder: true, maxIGFAWeightKg: 155.0, naturalMaxWeightKg: 200.0,
    allometryA: 0.0085, allometryB: 3.03, rareMorphs: { albino: 0.001, melanistic: 0.002, xanthic: 0.001 },
    sensory: { vision: 0.35, lateralLine: 0.96, olfaction: 0.98 },
    preferredLures: ['LiveBait', 'SurfSinker', 'VerticalMetalJig'], fightArchetype: 'BottomRoller',
    igfaNote: '155 kg / 341 lb 11 oz IGFA All-Tackle (Rio Solimoes, Brazil 2009)'
  },
  {
    id: 'SP_007', scientificName: 'Silurus glanis', commonNameEN: 'Wels Catfish', commonNameVI: 'Cá Nheo Châu Âu',
    habitat: 'Coolwater', biomes: ['EuropeanCarpRiver'], tempMinC: 18, tempMaxC: 26, minDO: 4.0, depthMinM: 2, depthMaxM: 28,
    salinityMinPPT: 0, salinityMaxPPT: 2.0, hasSwimBladder: true, maxIGFAWeightKg: 134.97, naturalMaxWeightKg: 165.0,
    allometryA: 0.0068, allometryB: 3.04, rareMorphs: { albino: 0.004, melanistic: 0.002, xanthic: 0.002 },
    sensory: { vision: 0.30, lateralLine: 0.95, olfaction: 0.95 },
    preferredLures: ['LiveBait', 'GroundbaitFeeder', 'LippedCrankbait', 'JigHead'], fightArchetype: 'BottomRoller',
    igfaNote: '134.97 kg / 297 lb 9 oz IGFA (Po River, Italy 2010); nocturnal deep-hole hunter'
  },
  {
    id: 'SP_008', scientificName: 'Micropterus salmoides', commonNameEN: 'Largemouth Bass', commonNameVI: 'Cá Vược Miệng Rộng',
    habitat: 'Coolwater', biomes: ['NorthAmericaTemperate', 'UrbanHarbor'], tempMinC: 19, tempMaxC: 27, minDO: 5.0, depthMinM: 0.5, depthMaxM: 12,
    salinityMinPPT: 0, salinityMaxPPT: 3.0, hasSwimBladder: true, maxIGFAWeightKg: 10.1, naturalMaxWeightKg: 11.4,
    allometryA: 0.0112, allometryB: 3.08, rareMorphs: { albino: 0.002, melanistic: 0.003, xanthic: 0.002 },
    sensory: { vision: 0.92, lateralLine: 0.88, olfaction: 0.60 },
    preferredLures: ['TexasCarolinaRig', 'HollowBodyFrog', 'LippedCrankbait', 'Jerkbait', 'DropShot'], fightArchetype: 'HeadshakeJumper',
    igfaNote: '10.1 kg / 22 lb 4 oz tied IGFA All-Tackle (Georgia USA 1932 & Lake Biwa Japan 2009)'
  },
  {
    id: 'SP_009', scientificName: 'Esox lucius', commonNameEN: 'Northern Pike', commonNameVI: 'Cá Chó Bắc',
    habitat: 'Coolwater', biomes: ['EuropeanCarpRiver', 'NorthAmericaTemperate', 'ArcticIceTundra'], tempMinC: 3, tempMaxC: 23, minDO: 5.5, depthMinM: 0.8, depthMaxM: 15,
    salinityMinPPT: 0, salinityMaxPPT: 6.0, hasSwimBladder: true, maxIGFAWeightKg: 25.0, naturalMaxWeightKg: 28.4,
    allometryA: 0.0061, allometryB: 3.05, rareMorphs: { albino: 0.001, melanistic: 0.003, xanthic: 0.002 },
    sensory: { vision: 0.95, lateralLine: 0.90, olfaction: 0.45 },
    preferredLures: ['Jerkbait', 'LippedCrankbait', 'MicroSpoon', 'Streamer'], fightArchetype: 'CoverSnagger',
    igfaNote: '25 kg / 55 lb 1 oz IGFA (Germany 1986); razor teeth require wire/titanium leader'
  },
  {
    id: 'SP_010', scientificName: 'Oncorhynchus mykiss', commonNameEN: 'Rainbow Trout', commonNameVI: 'Cá Hồi Vân',
    habitat: 'Coldwater', biomes: ['AlpineMountainStream', 'NorthAmericaTemperate', 'ArcticIceTundra'], tempMinC: 7, tempMaxC: 16, minDO: 6.5, depthMinM: 0.3, depthMaxM: 18,
    salinityMinPPT: 0, salinityMaxPPT: 32.0, hasSwimBladder: true, maxIGFAWeightKg: 21.77, naturalMaxWeightKg: 24.0,
    allometryA: 0.0105, allometryB: 3.01, rareMorphs: { albino: 0.005, melanistic: 0.002, xanthic: 0.006 },
    sensory: { vision: 0.98, lateralLine: 0.85, olfaction: 0.72 },
    preferredLures: ['DryFly', 'Nymph', 'MicroSpoon', 'DropShot'], fightArchetype: 'HeadshakeJumper',
    igfaNote: 'Extremely wary of footsteps, shadow, and high-RI line; heat-stressed above 20-21 C'
  },
  {
    id: 'SP_011', scientificName: 'Lates calcarifer', commonNameEN: 'Barramundi', commonNameVI: 'Cá Chẽm',
    habitat: 'BrackishEstuary', biomes: ['MangroveEstuary', 'SEAsiaMekong', 'UrbanHarbor'], tempMinC: 24, tempMaxC: 31, minDO: 4.5, depthMinM: 0.5, depthMaxM: 15,
    salinityMinPPT: 0.5, salinityMaxPPT: 32.0, hasSwimBladder: true, maxIGFAWeightKg: 44.65, naturalMaxWeightKg: 60.0,
    allometryA: 0.0118, allometryB: 3.04, rareMorphs: { albino: 0.002, melanistic: 0.002, xanthic: 0.004 },
    sensory: { vision: 0.88, lateralLine: 0.92, olfaction: 0.70 },
    preferredLures: ['Jerkbait', 'Popper', 'WalkingBait', 'JigHead', 'LiveBait'], fightArchetype: 'Tailwalker',
    igfaNote: 'Tide-driven mangrove ambush hunter; peaks during incoming tide + Solunar major'
  },
  {
    id: 'SP_012', scientificName: 'Megalops atlanticus', commonNameEN: 'Atlantic Tarpon', commonNameVI: 'Cá Cháo Lớn',
    habitat: 'BrackishEstuary', biomes: ['MangroveEstuary', 'SurfAndRock', 'TropicalCoralReef'], tempMinC: 23, tempMaxC: 30, minDO: 4.0, depthMinM: 1, depthMaxM: 25,
    salinityMinPPT: 1.0, salinityMaxPPT: 36.0, hasSwimBladder: true, maxIGFAWeightKg: 130.0, naturalMaxWeightKg: 160.0,
    allometryA: 0.0074, allometryB: 3.06, rareMorphs: { albino: 0.001, melanistic: 0.001, xanthic: 0.002 },
    sensory: { vision: 0.90, lateralLine: 0.90, olfaction: 0.65 },
    preferredLures: ['Streamer', 'LiveBait', 'Jerkbait', 'WalkingBait'], fightArchetype: 'Tailwalker',
    igfaNote: '130 kg / 286 lb 9 oz IGFA (Guinea-Bissau 2003); iconic acrobatic tailwalks require Bow-to-the-Fish'
  },
  {
    id: 'SP_013', scientificName: 'Caranx ignobilis', commonNameEN: 'Giant Trevally (GT)', commonNameVI: 'Cá Khế Khổng Lồ',
    habitat: 'CoralReef', biomes: ['TropicalCoralReef', 'SurfAndRock'], tempMinC: 23, tempMaxC: 30, minDO: 5.5, depthMinM: 1, depthMaxM: 45,
    salinityMinPPT: 30.0, salinityMaxPPT: 38.0, hasSwimBladder: true, maxIGFAWeightKg: 72.8, naturalMaxWeightKg: 80.0,
    allometryA: 0.0175, allometryB: 2.98, rareMorphs: { albino: 0.001, melanistic: 0.006, xanthic: 0.002 },
    sensory: { vision: 0.95, lateralLine: 0.94, olfaction: 0.60 },
    preferredLures: ['Popper', 'WalkingBait', 'VerticalMetalJig'], fightArchetype: 'ReefDiver',
    igfaNote: '72.8 kg (>150 lb) IGFA class; smashes topwater poppers and dives straight into razor coral'
  },
  {
    id: 'SP_014', scientificName: 'Hippoglossus stenolepis', commonNameEN: 'Pacific Halibut', commonNameVI: 'Cá Bơn Khổng Lồ',
    habitat: 'Coldwater', biomes: ['NordicFjord', 'ArcticIceTundra'], tempMinC: 2, tempMaxC: 11, minDO: 6.0, depthMinM: 15, depthMaxM: 180,
    salinityMinPPT: 30.0, salinityMaxPPT: 36.0, hasSwimBladder: false, maxIGFAWeightKg: 208.0, naturalMaxWeightKg: 240.0,
    allometryA: 0.0094, allometryB: 3.12, rareMorphs: { albino: 0.003, melanistic: 0.002, xanthic: 0.001 },
    sensory: { vision: 0.72, lateralLine: 0.90, olfaction: 0.92 },
    preferredLures: ['VerticalMetalJig', 'LiveBait', 'SurfSinker'], fightArchetype: 'BottomRoller',
    igfaNote: '208 kg / 459 lb IGFA (Alaska 1996); no swim bladder, hugs seafloor like concrete slab'
  },
  {
    id: 'SP_015', scientificName: 'Thunnus thynnus', commonNameEN: 'Atlantic Bluefin Tuna', commonNameVI: 'Cá Ngừ Vây Xanh',
    habitat: 'OffshorePelagic', biomes: ['OffshorePelagic', 'NordicFjord'], tempMinC: 10, tempMaxC: 22, minDO: 6.5, depthMinM: 5, depthMaxM: 250,
    salinityMinPPT: 33.0, salinityMaxPPT: 38.0, hasSwimBladder: false, maxIGFAWeightKg: 678.6, naturalMaxWeightKg: 725.0,
    allometryA: 0.0182, allometryB: 3.01, rareMorphs: { albino: 0.0005, melanistic: 0.001, xanthic: 0.001 },
    sensory: { vision: 0.96, lateralLine: 0.95, olfaction: 0.75 },
    preferredLures: ['Popper', 'VerticalMetalJig', 'LiveBait', 'Streamer'], fightArchetype: 'PelagicSprinter',
    igfaNote: '678.6 kg / 1,496 lb IGFA (Nova Scotia 1979); hunts SST breaks and strips 300m+ of spool'
  },
  {
    id: 'SP_016', scientificName: 'Istiompax indica', commonNameEN: 'Black Marlin', commonNameVI: 'Cá Cờ Đen',
    habitat: 'OffshorePelagic', biomes: ['OffshorePelagic'], tempMinC: 22, tempMaxC: 29, minDO: 6.0, depthMinM: 2, depthMaxM: 200,
    salinityMinPPT: 33.0, salinityMaxPPT: 38.0, hasSwimBladder: true, maxIGFAWeightKg: 708.0, naturalMaxWeightKg: 750.0,
    allometryA: 0.0052, allometryB: 3.09, rareMorphs: { albino: 0.0005, melanistic: 0.002, xanthic: 0.001 },
    sensory: { vision: 0.97, lateralLine: 0.95, olfaction: 0.65 },
    preferredLures: ['LiveBait', 'Popper', 'Streamer'], fightArchetype: 'Tailwalker',
    igfaNote: '708 kg / 1,560 lb IGFA (Cabo Blanco, Peru 1953); bill-whacks bait before swallow (drop-back technique)'
  },
  {
    id: 'SP_017', scientificName: 'Xiphias gladius', commonNameEN: 'Broadbill Swordfish', commonNameVI: 'Cá Kiếm',
    habitat: 'OffshorePelagic', biomes: ['OffshorePelagic'], tempMinC: 12, tempMaxC: 26, minDO: 5.5, depthMinM: 20, depthMaxM: 350,
    salinityMinPPT: 33.0, salinityMaxPPT: 38.0, hasSwimBladder: true, maxIGFAWeightKg: 536.0, naturalMaxWeightKg: 600.0,
    allometryA: 0.0058, allometryB: 3.08, rareMorphs: { albino: 0.0005, melanistic: 0.002, xanthic: 0.001 },
    sensory: { vision: 0.96, lateralLine: 0.94, olfaction: 0.62 },
    preferredLures: ['LiveBait', 'VerticalMetalJig'], fightArchetype: 'PelagicSprinter',
    igfaNote: '536 kg / 1,182 lb IGFA (Chile 1953); deep daytime drop-back specialist'
  },
  {
    id: 'SP_018', scientificName: 'Thunnus albacares', commonNameEN: 'Yellowfin Tuna', commonNameVI: 'Cá Ngừ Vây Vàng',
    habitat: 'OffshorePelagic', biomes: ['OffshorePelagic', 'TropicalCoralReef'], tempMinC: 20, tempMaxC: 28, minDO: 6.0, depthMinM: 3, depthMaxM: 180,
    salinityMinPPT: 33.0, salinityMaxPPT: 38.0, hasSwimBladder: true, maxIGFAWeightKg: 193.7, naturalMaxWeightKg: 210.0,
    allometryA: 0.0170, allometryB: 3.00, rareMorphs: { albino: 0.0005, melanistic: 0.001, xanthic: 0.002 },
    sensory: { vision: 0.95, lateralLine: 0.92, olfaction: 0.72 },
    preferredLures: ['Popper', 'VerticalMetalJig', 'LiveBait'], fightArchetype: 'PelagicSprinter',
    igfaNote: '193.7 kg / 427 lb IGFA (2012); blistering runs and deep death-circles under the hull'
  }
];

// Curated real-world fish catalog organized by ecological group to reach 252 unique real species
const ADDITIONAL_GROUPS = [
  {
    habitat: 'Warmwater', biomes: ['SEAsiaMekong'], temp: [24, 31], minDO: 3.8, depth: [0.5, 16], sal: [0, 1],
    lures: ['HollowBodyFrog', 'LippedCrankbait', 'GroundbaitFeeder', 'LiveBait', 'JigHead'],
    list: [
      ['Channa striata', 'Striped Snakehead', 'Cá Lóc Đen', 4.5, 'CoverSnagger'],
      ['Channa lucius', 'Forest Snakehead', 'Cá Dày', 3.2, 'CoverSnagger'],
      ['Hampala macrolepidota', 'Hampala Barb', 'Cá Ngựa Nam', 6.5, 'HeadshakeJumper'],
      ['Hampala dispar', 'Eye-Spot Barb', 'Cá Ngựa Chấm', 3.8, 'HeadshakeJumper'],
      ['Wallago attu', 'Wallago Catfish', 'Cá Leo', 45.0, 'BottomRoller'],
      ['Wallago leerii', 'Tapah Catfish', 'Cá Nheo Sông', 86.0, 'BottomRoller'],
      ['Pangasius sanitwongsei', 'Chao Phraya Giant Catfish', 'Cá Vồ Cờ', 150.0, 'PelagicSprinter'],
      ['Pangasius larnaudii', 'Black Ear Catfish', 'Cá Vồ Đém', 12.0, 'BottomRoller'],
      ['Pangasius conchophilus', 'Snail-Eating Catfish', 'Cá Hú', 8.5, 'BottomRoller'],
      ['Pangasius krempfi', 'Mekong Migratory Catfish', 'Cá Bông Lau', 14.0, 'PelagicSprinter'],
      ['Hemibagrus wyckioides', 'Asian Redtail Catfish', 'Cá Lăng Đuôi Đỏ', 80.0, 'BottomRoller'],
      ['Hemibagrus guttatus', 'Spotted Longbarbel Catfish', 'Cá Lăng Chấm', 22.0, 'BottomRoller'],
      ['Bagarius yarrelli', 'Goonch Catfish', 'Cá Chiên Khổng Lồ', 90.0, 'BottomRoller'],
      ['Probarbus jullieni', 'Jullien Golden Carp', 'Cá Trà Sóc', 70.0, 'PelagicSprinter'],
      ['Tor tambroides', 'Malaysian Mahseer', 'Cá Ngựa Xám Mahseer', 28.0, 'PelagicSprinter'],
      ['Tor putitora', 'Golden Mahseer', 'Cá Mahseer Vàng', 54.0, 'PelagicSprinter'],
      ['Chitala ornata', 'Clown Featherback', 'Cá Thác Lác Cườm', 12.0, 'HeadshakeJumper'],
      ['Chitala lopis', 'Giant Featherback', 'Cá Nàng Hai', 18.0, 'HeadshakeJumper'],
      ['Notopterus notopterus', 'Bronze Featherback', 'Cá Thác Lác', 2.4, 'HeadshakeJumper'],
      ['Anabas testudineus', 'Climbing Perch', 'Cá Rô Đồng', 0.9, 'CoverSnagger'],
      ['Osphronemus goramy', 'Giant Gourami', 'Cá Tai Tượng', 11.5, 'CoverSnagger'],
      ['Oxyeleotris marmorata', 'Marble Goby', 'Cá Bống Tượng', 5.2, 'CoverSnagger'],
      ['Clarias batrachus', 'Walking Catfish', 'Cá Trê Trắng', 3.5, 'BottomRoller'],
      ['Clarias macrocephalus', 'Broadhead Catfish', 'Cá Trê Vàng', 2.8, 'BottomRoller'],
      ['Barbonymus gonionotus', 'Silver Barb', 'Cá Mè Vinh', 3.4, 'HeadshakeJumper'],
      ['Cirrhinus microlepis', 'Smallscale Mud Carp', 'Cá Duồng', 15.0, 'PelagicSprinter'],
      ['Cyclocheilichthys enoplos', 'Soldier River Barb', 'Cá Cóc', 14.0, 'PelagicSprinter'],
      ['Labeo chrysophekadion', 'Black Sharkminnow', 'Cá Ét Mọi', 9.5, 'BottomRoller'],
      ['Datnioides undecimradiatus', 'Mekong Tiger Perch', 'Cá Hổ Mê Kông', 6.5, 'CoverSnagger'],
      ['Scleropages formosus', 'Asian Arowana', 'Cá Rồng Châu Á', 7.5, 'HeadshakeJumper'],
      ['Mastacembelus armatus', 'Zig-Zag Spiny Eel', 'Cá Chạch Lấu', 4.2, 'CoverSnagger'],
      ['Kryptopterus geminus', 'Sheatfish', 'Cá Kết', 6.8, 'BottomRoller'],
      ['Micronema bleekeri', 'Bleeker Sheatfish', 'Cá Trèn Bầu', 5.5, 'BottomRoller'],
      ['Boesemania microlepis', 'Smallscale Croaker', 'Cá Sửu', 18.0, 'BottomRoller'],
      ['Pristolepis fasciata', 'Malayan Leaffish', 'Cá Rô Biển Ngọt', 1.2, 'CoverSnagger']
    ]
  },
  {
    habitat: 'Warmwater', biomes: ['AmazonCongo'], temp: [24, 30], minDO: 4.2, depth: [0.5, 22], sal: [0, 0.5],
    lures: ['Popper', 'Jerkbait', 'WalkingBait', 'LiveBait', 'VerticalMetalJig'],
    list: [
      ['Cichla temensis', 'Speckled Peacock Bass', 'Cá Hoàng Đế Nam Mỹ', 13.19, 'HeadshakeJumper'],
      ['Cichla ocellaris', 'Butterfly Peacock Bass', 'Cá Peacock Bass Bướm', 6.8, 'HeadshakeJumper'],
      ['Cichla melaniae', 'Xingu Peacock Bass', 'Cá Peacock Bass Xingu', 5.5, 'HeadshakeJumper'],
      ['Hydrolycus scomberoides', 'Payara Vampire Fish', 'Cá Ma Cà Rồng Payara', 17.8, 'HeadshakeJumper'],
      ['Hydrolycus armatus', 'Armatus Payara', 'Cá Payara Khổng Lồ', 21.0, 'HeadshakeJumper'],
      ['Salminus brasiliensis', 'Golden Dorado', 'Cá Dorado Vàng', 25.0, 'Tailwalker'],
      ['Phractocephalus hemioliopterus', 'Amazon Redtail Catfish', 'Cá Trê Đuôi Đỏ Amazon', 56.0, 'BottomRoller'],
      ['Pseudoplatystoma fasciatum', 'Barred Sorubim', 'Cá Trê Vằn Hổ', 38.0, 'BottomRoller'],
      ['Zungaro zungaro', 'Jau Catfish', 'Cá Jau Khổng Lồ', 55.0, 'BottomRoller'],
      ['Colossoma macropomum', 'Tambaqui Pacu', 'Cá Chim Trắng Amazon', 44.0, 'BottomRoller'],
      ['Piaractus brachypomus', 'Red-Bellied Pacu', 'Cá Pacu Bụng Đỏ', 25.0, 'BottomRoller'],
      ['Serrasalmus rhombeus', 'Black Piranha', 'Cá Hổ Đen Piranha', 4.2, 'CoverSnagger'],
      ['Pygocentrus nattereri', 'Red-Bellied Piranha', 'Cá Hổ Đỏ Piranha', 3.4, 'CoverSnagger'],
      ['Hoplias aimara', 'Giant Wolf Fish', 'Cá Sói Aimara', 40.0, 'CoverSnagger'],
      ['Hoplias malabaricus', 'Trahira Wolf Fish', 'Cá Sói Trahira', 6.0, 'CoverSnagger'],
      ['Osteoglossum bicirrhosum', 'Silver Arowana', 'Cá Ngân Long', 6.5, 'HeadshakeJumper'],
      ['Boulengerella cuvieri', 'Bicuda', 'Cá Nhồng Ngọt Bicuda', 9.0, 'Tailwalker'],
      ['Brycon amazonicus', 'Matrinxa', 'Cá Matrinxa', 4.8, 'HeadshakeJumper'],
      ['Hydrocynus goliath', 'Goliath Tigerfish', 'Cá Hổ Răng Kiếm Congo', 70.0, 'Tailwalker'],
      ['Hydrocynus vittatus', 'African Tigerfish', 'Cá Hổ Châu Phi', 16.5, 'Tailwalker'],
      ['Lates niloticus', 'Nile Perch', 'Cá Vược Sông Nile', 104.3, 'BottomRoller'],
      ['Bagrus docmak', 'Semutundu Catfish', 'Cá Trê Sông Congo', 35.0, 'BottomRoller'],
      ['Clarias gariepinus', 'African Sharptooth Catfish', 'Cá Trê Phi', 59.0, 'BottomRoller'],
      ['Distichodus lusosso', 'Longnose Distichodus', 'Cá Distichodus Congo', 8.0, 'PelagicSprinter'],
      ['Cichla piquiti', 'Blue Peacock Bass', 'Cá Peacock Bass Xanh', 5.8, 'HeadshakeJumper']
    ]
  },
  {
    habitat: 'BrackishEstuary', biomes: ['MangroveEstuary', 'UrbanHarbor'], temp: [20, 30], minDO: 4.5, depth: [0.5, 18], sal: [1, 34],
    lures: ['WalkingBait', 'Jerkbait', 'Popper', 'JigHead', 'LiveBait'],
    list: [
      ['Centropomus undecimalis', 'Common Snook', 'Cá Chẽm Mỹ Snook', 24.3, 'Tailwalker'],
      ['Sciaenops ocellatus', 'Red Drum (Redfish)', 'Cá Đù Đỏ Redfish', 42.7, 'BottomRoller'],
      ['Pogonias cromis', 'Black Drum', 'Cá Đù Đen', 51.3, 'BottomRoller'],
      ['Cynoscion nebulosus', 'Spotted Seatrout', 'Cá Đù Đốm Biển', 7.9, 'HeadshakeJumper'],
      ['Lutjanus argentimaculatus', 'Mangrove Jack', 'Cá Hồng Bạc Rừng Đước', 16.0, 'CoverSnagger'],
      ['Lutjanus johnii', 'Golden Snapper', 'Cá Hồng Chấm Vàng', 15.0, 'ReefDiver'],
      ['Lutjanus russellii', 'Moses Snapper', 'Cá Hồng Chấm Đen', 5.5, 'ReefDiver'],
      ['Acanthopagrus latus', 'Yellowfin Seabream', 'Cá Tráp Vây Vàng', 4.2, 'CoverSnagger'],
      ['Acanthopagrus schlegelii', 'Blackhead Seabream', 'Cá Tráp Đen', 5.4, 'CoverSnagger'],
      ['Lateolabrax japonicus', 'Japanese Seabass', 'Cá Vược Biển Nhật', 14.5, 'Tailwalker'],
      ['Eleutheronema tetradactylum', 'Fourfinger Threadfin', 'Cá Chét Bốn Râu', 18.0, 'PelagicSprinter'],
      ['Polydactylus macrochir', 'King Threadfin', 'Cá Chét Vua', 32.0, 'PelagicSprinter'],
      ['Mugil cephalus', 'Flathead Grey Mullet', 'Cá Đối Mục', 6.8, 'PelagicSprinter'],
      ['Chanos chanos', 'Milkfish', 'Cá Măng Sữa', 18.5, 'Tailwalker'],
      ['Elops saurus', 'Ladyfish', 'Cá Cháo Măng', 7.4, 'Tailwalker'],
      ['Albula vulpes', 'Bonefish', 'Cá Mòi Xương Bonefish', 8.6, 'PelagicSprinter'],
      ['Trachinotus falcatus', 'Permit', 'Cá Chim Vây Dài Permit', 27.2, 'PelagicSprinter'],
      ['Trachinotus blochii', 'Snubnose Pompano', 'Cá Chim Vây Vàng', 12.0, 'PelagicSprinter'],
      ['Scomberoides commersonnianus', 'Talang Queenfish', 'Cá Bè Lão', 17.9, 'Tailwalker'],
      ['Platycephalus fuscus', 'Dusky Flathead', 'Cá Chai Bùn', 12.0, 'BottomRoller'],
      ['Scatophagus argus', 'Spotted Scat', 'Cá Nâu', 2.4, 'CoverSnagger'],
      ['Siganus guttatus', 'Orange-Spotted Spinefoot', 'Cá Dìa Bông', 2.6, 'CoverSnagger'],
      ['Epinephelus coioides', 'Orange-Spotted Grouper', 'Cá Mú Chấm Cam', 32.0, 'ReefDiver'],
      ['Nibea soldado', 'Soldier Croaker', 'Cá Đù Bạc Cửa Sông', 9.5, 'BottomRoller'],
      ['Protonibea diacanthus', 'Blackspotted Croaker', 'Cá Sủ Vàng', 45.0, 'BottomRoller']
    ]
  },
  {
    habitat: 'CoralReef', biomes: ['TropicalCoralReef'], temp: [23, 30], minDO: 5.5, depth: [2, 80], sal: [31, 38],
    lures: ['Popper', 'VerticalMetalJig', 'WalkingBait', 'LiveBait'],
    list: [
      ['Seriola dumerili', 'Greater Amberjack', 'Cá Cam Khổng Lồ', 74.0, 'ReefDiver'],
      ['Seriola lalandi', 'Yellowtail Kingfish', 'Cá Cam Vây Vàng', 52.0, 'ReefDiver'],
      ['Gymnosarda unicolor', 'Dogtooth Tuna', 'Cá Ngừ Răng Chó', 107.5, 'ReefDiver'],
      ['Caranx melampygus', 'Bluefin Trevally', 'Cá Khế Vây Xanh', 13.5, 'ReefDiver'],
      ['Caranx sexfasciatus', 'Bigeye Trevally', 'Cá Khế Mắt To', 14.3, 'ReefDiver'],
      ['Gnathanodon speciosus', 'Golden Trevally', 'Cá Khế Vàng', 15.0, 'PelagicSprinter'],
      ['Plectropomus leopardus', 'Coral Trout', 'Cá Mú Đỏ San Hô', 23.6, 'ReefDiver'],
      ['Epinephelus lanceolatus', 'Giant Grouper', 'Cá Mú Nghệ Khổng Lồ', 280.0, 'ReefDiver'],
      ['Epinephelus itajara', 'Atlantic Goliath Grouper', 'Cá Mú Goliath', 308.4, 'ReefDiver'],
      ['Epinephelus malabaricus', 'Malabar Grouper', 'Cá Mú Cọp', 95.0, 'ReefDiver'],
      ['Variola louti', 'Yellow-Edged Lyretail', 'Cá Mú Đuôi Én', 12.0, 'ReefDiver'],
      ['Lutjanus bohar', 'Two-Spot Red Snapper', 'Cá Hồng Đỏ Rạn Đá', 15.8, 'ReefDiver'],
      ['Lutjanus sebae', 'Emperor Red Snapper', 'Cá Hồng Hoàng Đế', 32.7, 'ReefDiver'],
      ['Aprion virescens', 'Green Jobfish', 'Cá Hồng Xanh', 21.5, 'PelagicSprinter'],
      ['Lethrinus nebulosus', 'Spangled Emperor', 'Cá Hè Bông', 11.2, 'ReefDiver'],
      ['Sphyraena barracuda', 'Great Barracuda', 'Cá Nhồng Khổng Lồ', 46.4, 'Tailwalker'],
      ['Scomberomorus commerson', 'Narrow-Barred Spanish Mackerel', 'Cá Thu Ảo', 44.9, 'PelagicSprinter'],
      ['Rachycentron canadum', 'Cobia', 'Cá Bớp Biển', 61.5, 'PelagicSprinter'],
      ['Cheilinus undulatus', 'Humphead Wrasse', 'Cá Bàng Chài Đầu Gù', 190.0, 'ReefDiver'],
      ['Etelis carbunculus', 'Ruby Snapper', 'Cá Hồng Ruby Đáy Sâu', 24.0, 'BottomRoller'],
      ['Pristipomoides filamentosus', 'Crimson Jobfish', 'Cá Hồng Đáy Sâu', 18.0, 'BottomRoller'],
      ['Alectis ciliaris', 'African Pompano', 'Cá Ông Tiên Biển', 22.9, 'PelagicSprinter'],
      ['Elagatis bipinnulata', 'Rainbow Runner', 'Cá Cam Cầu Vồng', 15.2, 'PelagicSprinter'],
      ['Diagramma pictum', 'Painted Sweetlips', 'Cá Kẽm Hoa', 9.0, 'ReefDiver'],
      ['Sphyraena jello', 'Pickhandle Barracuda', 'Cá Nhồng Sọc', 19.0, 'Tailwalker']
    ]
  },
  {
    habitat: 'Coolwater', biomes: ['NorthAmericaTemperate'], temp: [12, 26], minDO: 5.0, depth: [0.5, 25], sal: [0, 2],
    lures: ['TexasCarolinaRig', 'LippedCrankbait', 'DropShot', 'NedRig', 'Jerkbait', 'JigHead'],
    list: [
      ['Micropterus dolomieu', 'Smallmouth Bass', 'Cá Vược Miệng Nhỏ', 5.41, 'HeadshakeJumper'],
      ['Micropterus punctulatus', 'Spotted Bass', 'Cá Vược Đốm', 5.1, 'HeadshakeJumper'],
      ['Esox masquinongy', 'Muskellunge (Muskie)', 'Cá Chó Khổng Lồ Muskie', 30.6, 'CoverSnagger'],
      ['Sander vitreus', 'Walleye', 'Cá Mắt Thủy Tinh Walleye', 11.34, 'BottomRoller'],
      ['Sander canadensis', 'Sauger', 'Cá Sauger', 3.9, 'BottomRoller'],
      ['Perca flavescens', 'Yellow Perch', 'Cá Rô Vàng Bắc Mỹ', 1.9, 'CoverSnagger'],
      ['Pomoxis nigromaculatus', 'Black Crappie', 'Cá Crappie Đen', 2.48, 'CoverSnagger'],
      ['Pomoxis annularis', 'White Crappie', 'Cá Crappie Trắng', 2.35, 'CoverSnagger'],
      ['Lepomis macrochirus', 'Bluegill Sunfish', 'Cá Thái Dương Mang Xanh', 2.15, 'CoverSnagger'],
      ['Lepomis microlophus', 'Redear Sunfish', 'Cá Thái Dương Tai Đỏ', 2.8, 'CoverSnagger'],
      ['Ictalurus furcatus', 'Blue Catfish', 'Cá Trê Xanh Bắc Mỹ', 64.9, 'BottomRoller'],
      ['Pylodictis olivaris', 'Flathead Catfish', 'Cá Trê Đầu Bẹt', 55.8, 'BottomRoller'],
      ['Ictalurus punctatus', 'Channel Catfish', 'Cá Nheo Kênh Mỹ', 26.3, 'BottomRoller'],
      ['Atractosteus spatula', 'Alligator Gar', 'Cá Sấu Hỏa Tiễn Khổng Lồ', 148.3, 'HeadshakeJumper'],
      ['Lepisosteus osseus', 'Longnose Gar', 'Cá Sấu Hỏa Tiễn Mõm Dài', 22.8, 'HeadshakeJumper'],
      ['Lepisosteus oculatus', 'Spotted Gar', 'Cá Sấu Hỏa Tiễn Đốm', 6.5, 'CoverSnagger'],
      ['Amia calva', 'Bowfin', 'Cá Cung Bowfin', 9.75, 'CoverSnagger'],
      ['Morone chrysops', 'White Bass', 'Cá Vược Trắng', 3.1, 'PelagicSprinter'],
      ['Morone saxatilis', 'Striped Bass', 'Cá Vược Sọc', 37.1, 'PelagicSprinter'],
      ['Acipenser transmontanus', 'White Sturgeon', 'Cá Tầm Trắng', 212.3, 'Tailwalker'],
      ['Acipenser fulvescens', 'Lake Sturgeon', 'Cá Tầm Hồ', 76.2, 'BottomRoller'],
      ['Polyodon spathula', 'American Paddlefish', 'Cá Tầm Mái Chèo', 74.4, 'PelagicSprinter'],
      ['Aplodinotus grunniens', 'Freshwater Drum', 'Cá Đù Nước Ngọt', 24.7, 'BottomRoller'],
      ['Ictiobus cyprinellus', 'Bigmouth Buffalo', 'Cá Trâu Miệng Rộng', 31.9, 'BottomRoller'],
      ['Catostomus commersonii', 'White Sucker', 'Cá Mút Trắng', 3.5, 'BottomRoller']
    ]
  },
  {
    habitat: 'Coldwater', biomes: ['AlpineMountainStream', 'ArcticIceTundra'], temp: [2, 16], minDO: 6.5, depth: [0.3, 45], sal: [0, 32],
    lures: ['DryFly', 'Nymph', 'Streamer', 'MicroSpoon', 'DropShot'],
    list: [
      ['Salmo trutta', 'Brown Trout', 'Cá Hồi Nâu', 20.09, 'HeadshakeJumper'],
      ['Salvelinus fontinalis', 'Brook Trout', 'Cá Hồi Suối Đốm', 6.57, 'HeadshakeJumper'],
      ['Salvelinus namaycush', 'Lake Trout', 'Cá Hồi Hồ Sâu', 33.1, 'BottomRoller'],
      ['Salvelinus alpinus', 'Arctic Char', 'Cá Hồi Bắc Cực', 14.77, 'PelagicSprinter'],
      ['Salvelinus malma', 'Dolly Varden', 'Cá Hồi Dolly Varden', 12.2, 'HeadshakeJumper'],
      ['Salvelinus confluentus', 'Bull Trout', 'Cá Hồi Đầu Bò', 14.5, 'BottomRoller'],
      ['Oncorhynchus clarkii', 'Cutthroat Trout', 'Cá Hồi Cắt Cổ', 18.6, 'HeadshakeJumper'],
      ['Oncorhynchus tshawytscha', 'Chinook King Salmon', 'Cá Hồi Vua Chinook', 44.1, 'PelagicSprinter'],
      ['Oncorhynchus kisutch', 'Coho Silver Salmon', 'Cá Hồi Bạc Coho', 15.08, 'Tailwalker'],
      ['Oncorhynchus nerka', 'Sockeye Salmon', 'Cá Hồi Đỏ Sockeye', 6.88, 'PelagicSprinter'],
      ['Oncorhynchus gorbuscha', 'Pink Salmon', 'Cá Hồi Hồng', 6.74, 'HeadshakeJumper'],
      ['Oncorhynchus keta', 'Chum Salmon', 'Cá Hồi Chó Chum', 15.88, 'PelagicSprinter'],
      ['Salmo salar', 'Atlantic Salmon', 'Cá Hồi Đại Tây Dương', 35.89, 'Tailwalker'],
      ['Hucho taimen', 'Siberian Taimen', 'Cá Hồi Taimen Khổng Lồ', 65.0, 'HeadshakeJumper'],
      ['Hucho hucho', 'Danube Salmon (Huchen)', 'Cá Hồi Sông Danube', 34.8, 'HeadshakeJumper'],
      ['Parahucho perryi', 'Sakhalin Taimen (Ito)', 'Cá Hồi Ito Nhật Bản', 24.0, 'HeadshakeJumper'],
      ['Thymallus arcticus', 'Arctic Grayling', 'Cá Cờ Suối Bắc Cực', 2.7, 'HeadshakeJumper'],
      ['Thymallus thymallus', 'European Grayling', 'Cá Cờ Suối Châu Âu', 2.4, 'HeadshakeJumper'],
      ['Stenodus leucichthys', 'Inconnu (Sheefish)', 'Cá Bạch Ngư Sheefish', 24.0, 'Tailwalker'],
      ['Lota lota', 'Burbot', 'Cá Tuyết Nước Ngọt Burbot', 11.4, 'BottomRoller'],
      ['Coregonus clupeaformis', 'Lake Whitefish', 'Cá Trắng Hồ Băng', 6.9, 'BottomRoller'],
      ['Oncorhynchus masou', 'Cherry Salmon (Yamame)', 'Cá Hồi Anh Đào', 7.1, 'HeadshakeJumper'],
      ['Salvelinus leucomaenis', 'Whitespotted Char (Iwana)', 'Cá Hồi Đốm Trắng Iwana', 6.2, 'HeadshakeJumper'],
      ['Brachymystax lenok', 'Lenok Trout', 'Cá Hồi Lenok', 8.0, 'HeadshakeJumper'],
      ['Prosopium williamsoni', 'Mountain Whitefish', 'Cá Trắng Núi Cao', 2.9, 'BottomRoller']
    ]
  },
  {
    habitat: 'Coolwater', biomes: ['EuropeanCarpRiver'], temp: [8, 25], minDO: 4.5, depth: [0.5, 20], sal: [0, 3],
    lures: ['GroundbaitFeeder', 'JigHead', 'LippedCrankbait', 'DropShot', 'MicroSpoon'],
    list: [
      ['Cyprinus carpio', 'Common Carp', 'Cá Chép Thường', 48.0, 'BottomRoller'],
      ['Cyprinus carpio specularis', 'Mirror Carp', 'Cá Chép Gương', 51.2, 'BottomRoller'],
      ['Ctenopharyngodon idella', 'Grass Carp', 'Cá Trắm Cỏ', 39.75, 'PelagicSprinter'],
      ['Mylopharyngodon piceus', 'Black Carp', 'Cá Trắm Đen', 45.0, 'BottomRoller'],
      ['Hypophthalmichthys molitrix', 'Silver Carp', 'Cá Mè Trắng', 35.0, 'HeadshakeJumper'],
      ['Hypophthalmichthys nobilis', 'Bighead Carp', 'Cá Mè Hoa', 40.8, 'BottomRoller'],
      ['Tinca tinca', 'Tench', 'Cá Mè Xanh Châu Âu', 6.9, 'CoverSnagger'],
      ['Abramis brama', 'Common Bream', 'Cá Vền Châu Âu', 8.2, 'BottomRoller'],
      ['Barbus barbus', 'European Barbel', 'Cá Ngựa Sông Châu Âu', 12.1, 'BottomRoller'],
      ['Sander lucioperca', 'Zander (Pike-Perch)', 'Cá Vược Chó Zander', 15.4, 'BottomRoller'],
      ['Perca fluviatilis', 'European Perch', 'Cá Rô Sọc Châu Âu', 3.75, 'CoverSnagger'],
      ['Leuciscus aspius', 'Asp', 'Cá Mương Săn Mồi Asp', 12.0, 'PelagicSprinter'],
      ['Squalius cephalus', 'European Chub', 'Cá Chub Châu Âu', 5.7, 'CoverSnagger'],
      ['Leuciscus idus', 'Ide (Orfe)', 'Cá Ide', 4.3, 'CoverSnagger'],
      ['Rutilus rutilus', 'Common Roach', 'Cá Roach', 2.5, 'CoverSnagger'],
      ['Scardinius erythrophthalmus', 'Common Rudd', 'Cá Rudd Vây Đỏ', 2.4, 'CoverSnagger'],
      ['Carassius carassius', 'Crucian Carp', 'Cá Diếc Châu Âu', 3.9, 'CoverSnagger'],
      ['Carassius gibelio', 'Prussian Carp', 'Cá Diếc Bạc', 3.2, 'CoverSnagger'],
      ['Anguilla anguilla', 'European Eel', 'Lươn Biển Châu Âu', 6.6, 'CoverSnagger'],
      ['Acipenser ruthenus', 'Sterlet Sturgeon', 'Cá Tầm Sterlet', 16.0, 'BottomRoller'],
      ['Huso huso', 'Beluga Sturgeon', 'Cá Tầm Beluga', 320.0, 'BottomRoller'],
      ['Vimba vimba', 'Vimba Bream', 'Cá Vimba', 2.8, 'BottomRoller'],
      ['Chondrostoma nasus', 'Common Nase', 'Cá Nase', 2.5, 'BottomRoller'],
      ['Gymnocephalus cernua', 'Eurasian Ruffe', 'Cá Ruffe', 0.5, 'BottomRoller'],
      ['Alburnus alburnus', 'Common Bleak', 'Cá Mương Nhỏ', 0.25, 'HeadshakeJumper']
    ]
  },
  {
    habitat: 'Coldwater', biomes: ['NordicFjord', 'SurfAndRock'], temp: [3, 15], minDO: 6.0, depth: [5, 220], sal: [28, 36],
    lures: ['VerticalMetalJig', 'SurfSinker', 'LiveBait', 'JigHead'],
    list: [
      ['Gadus morhua', 'Atlantic Cod', 'Cá Tuyết Đại Tây Dương', 47.0, 'BottomRoller'],
      ['Pollachius virens', 'Saithe (Coalfish)', 'Cá Tuyết Đen Coalfish', 22.7, 'PelagicSprinter'],
      ['Pollachius pollachius', 'European Pollock', 'Cá Pollock', 12.4, 'ReefDiver'],
      ['Molva molva', 'Common Ling', 'Cá Ling Biển Sâu', 45.0, 'BottomRoller'],
      ['Brosme brosme', 'Cusk (Tusk)', 'Cá Tusk Đáy Đá', 17.2, 'BottomRoller'],
      ['Anarhichas lupus', 'Atlantic Wolffish', 'Cá Sói Biển Bắc', 23.6, 'BottomRoller'],
      ['Anarhichas minor', 'Spotted Wolffish', 'Cá Sói Đốm Biển Bắc', 27.9, 'BottomRoller'],
      ['Sebastes norvegicus', 'Golden Redfish', 'Cá Mú Đỏ Biển Lạnh', 15.0, 'BottomRoller'],
      ['Lophius piscatorius', 'European Monkfish', 'Cá Quỷ Đáy Biển', 57.7, 'BottomRoller'],
      ['Melanogrammus aeglefinus', 'Haddock', 'Cá Haddock', 9.9, 'BottomRoller'],
      ['Scomber scombrus', 'Atlantic Mackerel', 'Cá Thu Bắc Âu', 3.4, 'PelagicSprinter'],
      ['Dicentrarchus labrax', 'European Sea Bass', 'Cá Vược Biển Châu Âu', 10.1, 'Tailwalker'],
      ['Conger conger', 'European Conger Eel', 'Cá Chình Biển Khổng Lồ', 60.4, 'ReefDiver'],
      ['Dipturus batis', 'Common Skate', 'Cá Đuối Khổng Lồ Bắc Âu', 103.0, 'BottomRoller'],
      ['Scophthalmus maximus', 'Turbot', 'Cá Bơn Turbot', 18.2, 'BottomRoller'],
      ['Pleuronectes platessa', 'European Plaice', 'Cá Bơn Chấm Cam', 4.8, 'BottomRoller'],
      ['Ophiodon elongatus', 'Lingcod', 'Cá Tuyết Sói Lingcod', 37.5, 'ReefDiver'],
      ['Sebastes ruberrimus', 'Yelloweye Rockfish', 'Cá Đá Mắt Vàng', 18.0, 'BottomRoller'],
      ['Anoplopoma fimbria', 'Sablefish (Black Cod)', 'Cá Tuyết Đen Thái Bình Dương', 24.0, 'BottomRoller'],
      ['Hexagrammos decagrammus', 'Kelp Greenling', 'Cá Rạn Rong Biển', 2.4, 'ReefDiver'],
      ['Labrus bergylta', 'Ballan Wrasse', 'Cá Bàng Chài Biển Lạnh', 4.3, 'ReefDiver'],
      ['Merluccius merluccius', 'European Hake', 'Cá Hake', 15.0, 'BottomRoller'],
      ['Trisopterus luscus', 'Pouting', 'Cá Tuyết Bạc', 2.8, 'BottomRoller'],
      ['Somniosus microcephalus', 'Greenland Shark', 'Cá Mập Greenland', 775.0, 'BottomRoller'],
      ['Lamna nasus', 'Porbeagle Shark', 'Cá Mập Biển Lạnh', 230.0, 'PelagicSprinter']
    ]
  },
  {
    habitat: 'OffshorePelagic', biomes: ['OffshorePelagic', 'SurfAndRock'], temp: [16, 29], minDO: 5.5, depth: [1, 250], sal: [32, 38],
    lures: ['Popper', 'VerticalMetalJig', 'LiveBait', 'SurfSinker', 'Streamer'],
    list: [
      ['Makaira nigricans', 'Atlantic Blue Marlin', 'Cá Cờ Xanh Đại Tây Dương', 636.0, 'Tailwalker'],
      ['Kajikia audax', 'Striped Marlin', 'Cá Cờ Sọc', 224.1, 'Tailwalker'],
      ['Istiophorus platypterus', 'Indo-Pacific Sailfish', 'Cá Cờ Buồm', 100.2, 'Tailwalker'],
      ['Kajikia albida', 'White Marlin', 'Cá Cờ Trắng', 82.5, 'Tailwalker'],
      ['Tetrapturus angustirostris', 'Shortbill Spearfish', 'Cá Cờ Mũi Ngắn', 49.8, 'Tailwalker'],
      ['Thunnus obesus', 'Bigeye Tuna', 'Cá Ngừ Mắt To', 197.3, 'PelagicSprinter'],
      ['Thunnus alalunga', 'Albacore Tuna', 'Cá Ngừ Vây Dài', 40.0, 'PelagicSprinter'],
      ['Thunnus maccoyii', 'Southern Bluefin Tuna', 'Cá Ngừ Vây Xanh Nam', 167.5, 'PelagicSprinter'],
      ['Katsuwonus pelamis', 'Skipjack Tuna', 'Cá Ngừ Vằn', 20.5, 'PelagicSprinter'],
      ['Acanthocybium solandri', 'Wahoo', 'Cá Thu Ngàng Wahoo', 83.4, 'PelagicSprinter'],
      ['Coryphaena hippurus', 'Mahi-Mahi (Dolphinfish)', 'Cá Nục Heo Mahi-Mahi', 39.4, 'Tailwalker'],
      ['Scomberomorus cavalla', 'King Mackerel', 'Cá Thu Vua', 42.1, 'PelagicSprinter'],
      ['Pomatomus saltatrix', 'Bluefish', 'Cá Xanh Răng Sắc Bluefish', 14.4, 'HeadshakeJumper'],
      ['Pagrus auratus', 'Australasian Snapper', 'Cá Tráp Hồng New Zealand', 17.2, 'ReefDiver'],
      ['Arripis trutta', 'Kahawai (Australian Salmon)', 'Cá Kahawai', 8.7, 'HeadshakeJumper'],
      ['Argyrosomus japonicus', 'Mulloway (Kob)', 'Cá Sủ Biển Mulloway', 75.0, 'BottomRoller'],
      ['Chrysophrys major', 'Red Seabream (Madai)', 'Cá Tráp Đỏ Nhật Bản', 14.5, 'ReefDiver'],
      ['Paralichthys olivaceus', 'Olive Flounder (Hirame)', 'Cá Bơn Nhật Bản', 12.0, 'BottomRoller'],
      ['Trichiurus lepturus', 'Largehead Hairtail', 'Cá Hố Biển', 5.2, 'HeadshakeJumper'],
      ['Isurus oxyrinchus', 'Shortfin Mako Shark', 'Cá Mập Mako', 554.0, 'Tailwalker'],
      ['Galeocerdo cuvier', 'Tiger Shark', 'Cá Mập Hổ', 809.0, 'BottomRoller'],
      ['Sphyrna mokarran', 'Great Hammerhead', 'Cá Mập Đầu Búa Khổng Lồ', 580.0, 'PelagicSprinter'],
      ['Carcharhinus amblyrhynchos', 'Grey Reef Shark', 'Cá Mập Rạn Xám', 33.7, 'ReefDiver'],
      ['Ruvettus pretiosus', 'Oilfish', 'Cá Dầu Biển Sâu', 63.5, 'BottomRoller'],
      ['Lepidocybium flavobrunneum', 'Escolar', 'Cá Thu Dầu Đáy Sâu', 45.0, 'BottomRoller'],
      ['Nemadactylus macropterus', 'Tarakihi', 'Cá Tarakihi', 4.5, 'BottomRoller'],
      ['Polyprion oxygeneios', 'Hapuku (Groper)', 'Cá Mú Đáy Sâu Hapuku', 65.0, 'BottomRoller'],
      ['Beryx splendens', 'Splendid Alfonsino', 'Cá Sơn Biển Sâu', 4.2, 'BottomRoller'],
      ['Caranx hippos', 'Crevalle Jack', 'Cá Khế Đại Tây Dương', 29.9, 'PelagicSprinter'],
      ['Sarda sarda', 'Atlantic Bonito', 'Cá Ngừ Chù Đại Tây Dương', 9.1, 'PelagicSprinter'],
      ['Euthynnus affinis', 'Kawakawa', 'Cá Ngừ Bông', 13.6, 'PelagicSprinter'],
      ['Auxis thazard', 'Frigate Tuna', 'Cá Ngừ Ồ', 4.8, 'PelagicSprinter'],
      ['Mola mola', 'Ocean Sunfish (C&R Only)', 'Cá Mặt Trăng Đại Dương', 950.0, 'BottomRoller'],
      ['Nematistius pectoralis', 'Roosterfish', 'Cá Gà Trống Roosterfish', 51.7, 'PelagicSprinter']
    ]
  }
];

const allSpecies = [...FLAGSHIP_SPECIES];
let nextId = FLAGSHIP_SPECIES.length + 1;

for (const grp of ADDITIONAL_GROUPS) {
  for (const [sci, en, vi, igfaKg, archetype] of grp.list) {
    const id = `SP_${String(nextId++).padStart(3, '0')}`;
    const isSharkOrRay = /shark|skate|tuna/i.test(en) && /shark|skate|bluefin|albacore/i.test(en);
    allSpecies.push({
      id,
      scientificName: sci,
      commonNameEN: en,
      commonNameVI: vi,
      habitat: grp.habitat,
      biomes: grp.biomes,
      tempMinC: grp.temp[0],
      tempMaxC: grp.temp[1],
      minDO: grp.minDO,
      depthMinM: grp.depth[0],
      depthMaxM: grp.depth[1],
      salinityMinPPT: grp.sal[0],
      salinityMaxPPT: grp.sal[1],
      hasSwimBladder: !isSharkOrRay,
      maxIGFAWeightKg: igfaKg,
      naturalMaxWeightKg: Number((igfaKg * 1.18).toFixed(2)),
      allometryA: 0.0105,
      allometryB: 3.03,
      rareMorphs: { albino: 0.002, melanistic: 0.002, xanthic: 0.002 },
      sensory: {
        vision: archetype === 'BottomRoller' ? 0.52 : 0.88,
        lateralLine: 0.88,
        olfaction: archetype === 'BottomRoller' ? 0.92 : 0.62
      },
      preferredLures: grp.lures.slice(0, 3),
      fightArchetype: archetype,
      igfaNote: `IGFA-calibrated sports ceiling ${igfaKg} kg (${grp.habitat})`
    });
  }
}

// Verify uniqueness
const sciSet = new Set();
for (const sp of allSpecies) {
  if (sciSet.has(sp.scientificName)) {
    throw new Error(`Duplicate scientific name: ${sp.scientificName}`);
  }
  sciSet.add(sp.scientificName);
}

const speciesJson = {
  schemaVersion: '1.0',
  totalSpecies: allSpecies.length,
  species: allSpecies
};
fs.writeFileSync(path.join(OUT_DIR, 'fish_species_250.json'), JSON.stringify(speciesJson, null, 2), 'utf8');

// =========================================================================
// 100 MAPS MANIFEST ACROSS 12 MASTER BIOMES (EXACT COUNTS FROM PAGES 28-31)
// 10 + 8 + 9 + 10 + 12 + 9 + 10 + 7 + 6 + 7 + 8 + 4 = 100 maps!
// =========================================================================
const BIOME_MAPS = [
  // 1. SE Asia Mekong Delta & Canals (10)
  ['SEAsiaMekong', 'Southeast Asia', 0.2, 27.5, '#3b5c49', [
    ['MAP_001', 'Hồ Trị An (Đồng Nai)', 'Tri An Reservoir', 'Vietnam', 11.1167, 107.0833, 65, 'Lure Snakehead / Giant Barb / Catfish'],
    ['MAP_002', 'Sông Tiền — Mê Kông', 'Tien River Mekong Delta', 'Vietnam', 10.3500, 106.3600, 30, 'Bottom Mekong Giant Catfish / Feeder'],
    ['MAP_003', 'Sông Hậu — Cần Thơ', 'Hau River Can Tho', 'Vietnam', 10.0452, 105.7850, 28, 'Mekong Heavy Bottom / Live Bait'],
    ['MAP_004', 'Hồ Dầu Tiếng (Tây Ninh)', 'Dau Tieng Lake', 'Vietnam', 11.3333, 106.3667, 55, 'Topwater Frog Snakehead / Feeder'],
    ['MAP_005', 'Rừng Tràm U Minh Thượng', 'U Minh Thuong Peat Forest', 'Vietnam', 9.5917, 105.0917, 18, 'Weedless Frog Stealth Stalking'],
    ['MAP_006', 'Hồ Thác Bà (Yên Bái)', 'Thac Ba Reservoir', 'Vietnam', 21.7500, 105.0167, 120, 'Lure Hampala / Snakehead / Feeder'],
    ['MAP_007', 'Sông Chao Phraya', 'Chao Phraya River', 'Thailand', 13.9167, 100.4917, 25, 'Giant Catfish / Giant Barb'],
    ['MAP_008', 'Hồ Khao Laem', 'Khao Laem Reservoir', 'Thailand', 15.0333, 98.5833, 180, 'Giant Snakehead / Jungle Perch'],
    ['MAP_009', 'Hồ Cheow Lan (Khao Sok)', 'Cheow Lan Lake', 'Thailand', 8.9750, 98.8167, 260, 'Limestone Cliff Frog & Crankbait'],
    ['MAP_010', 'Biển Hồ Tonlé Sap', 'Tonle Sap Great Lake', 'Cambodia', 12.8833, 104.0667, 22, 'Flooded Forest Giant Catfish']
  ]],
  // 2. Amazon & Congo Rainforest (8)
  ['AmazonCongo', 'South America / Africa', 0.1, 27.0, '#2e4a36', [
    ['MAP_011', 'Lưu Vực Rio Negro', 'Rio Negro Blackwater', 'Brazil', -1.4500, -61.5500, 45, 'Heavy Topwater Peacock Bass / Arapaima'],
    ['MAP_012', 'Sông Solimões', 'Rio Solimoes Main Channel', 'Brazil', -3.3000, -60.6200, 50, 'Deep Channel Piraiba & Redtail'],
    ['MAP_013', 'Hồ Maku-Maku (Amazon)', 'Lake Maku-Maku', 'Peru', -4.8500, -73.7800, 35, 'Sight-Cast Rolling Arapaima'],
    ['MAP_014', 'Sông Marron', 'Rio Marron', 'Bolivia', -14.2000, -66.9000, 85, 'Golden Dorado & Payara Rapids'],
    ['MAP_015', 'Sông Xingu Rapids', 'Rio Xingu', 'Brazil', -3.2000, -52.2000, 95, 'Fast-Water Peacock Bass & Trairao'],
    ['MAP_016', 'Sông Congo (Inga Rapids)', 'Congo River Gorge', 'DR Congo', -5.5167, 13.6167, 160, 'Goliath Tigerfish Heavy Lure'],
    ['MAP_017', 'Sông Orinoco Delta', 'Orinoco River', 'Venezuela', 8.1500, -62.7000, 40, 'Payara & Peacock Bass'],
    ['MAP_018', 'Hồ Victoria (Sông Nile)', 'Lake Victoria Nile Headwaters', 'Uganda', 0.4333, 33.2000, 60, 'Nile Perch Trolling & Jigging']
  ]],
  // 3. Mangrove & Brackish Estuary (9)
  ['MangroveEstuary', 'Tropics / Subtropics', 18.0, 26.5, '#3d635d', [
    ['MAP_019', 'Đất Mũi Cà Mau', 'Ca Mau Cape Mangroves', 'Vietnam', 8.6000, 104.7333, 15, 'Tidal Barramundi & Mangrove Jack'],
    ['MAP_020', 'Rừng Sác Cần Giờ', 'Can Gio Biosphere Estuary', 'Vietnam', 10.4167, 106.8833, 16, 'Estuary Barramundi / Seabream / Snook'],
    ['MAP_021', 'Đầm Phá Tam Giang (Huế)', 'Tam Giang Lagoon', 'Vietnam', 16.5833, 107.6167, 20, 'Brackish Flats Topwater & Jig'],
    ['MAP_022', 'Rừng Đước Everglades', 'Florida Everglades', 'USA', 25.2866, -80.8987, 12, 'Snook / Tarpon / Redfish Flats'],
    ['MAP_023', 'Cassowary Coast', 'Cassowary Coast Estuary', 'Australia', -17.5200, 146.0300, 45, 'Trophy Barramundi & Threadfin'],
    ['MAP_024', 'Sông Daly (Northern Territory)', 'Daly River Estuary', 'Australia', -13.7500, 130.6800, 30, 'Run-off Barramundi Sight-Cast'],
    ['MAP_025', 'Vịnh Bengal — Sundarbans', 'Sundarbans Tidal Channels', 'India', 21.9500, 88.8900, 14, 'Mangrove Barramundi & Croaker'],
    ['MAP_026', 'Boca Grande Pass', 'Boca Grande Pass', 'USA', 26.7150, -82.2620, 25, 'Giant Migratory Tarpon'],
    ['MAP_027', 'Vịnh Nicoya Mangroves', 'Gulf of Nicoya', 'Costa Rica', 9.9500, -84.8500, 50, 'Pacific Snook & Corvina']
  ]],
  // 4. Tropical Coral Reef & Limestone Islands (10)
  ['TropicalCoralReef', 'Indo-Pacific / Tropics', 35.0, 27.5, '#197b96', [
    ['MAP_028', 'Vịnh Hạ Long (Quảng Ninh)', 'Ha Long Bay Limestone Karst', 'Vietnam', 20.9101, 107.1839, 240, 'Karst Reef Jigging / Grouper / Snapper'],
    ['MAP_029', 'Quần Đảo Phú Quốc', 'Phu Quoc Southern Reefs', 'Vietnam', 10.0200, 104.0100, 140, 'Reef Popping & Cobia Jigging'],
    ['MAP_030', 'Quần Đảo Côn Đảo', 'Con Dao Offshore Reefs', 'Vietnam', 8.6833, 106.6000, 260, 'Giant Trevally Popping & Dogtooth Jig'],
    ['MAP_031', 'Đảo Lý Sơn (Quảng Ngãi)', 'Ly Son Volcanic Reef', 'Vietnam', 15.3800, 109.1200, 180, 'Volcanic Cliff Rock & Reef Popping'],
    ['MAP_032', 'Rạn San Hô Maldives', 'Maldives Atoll Reefs', 'Maldives', 4.1755, 73.5093, 60, 'Atoll Edge GT Popping & Dogtooth'],
    ['MAP_033', 'Great Barrier Reef Outer', 'Great Barrier Reef', 'Australia', -16.9200, 146.2500, 80, 'GT / Coral Trout / Spanish Mackerel'],
    ['MAP_034', 'Quần Đảo Okinawa', 'Okinawa Kerama Reefs', 'Japan', 26.2000, 127.3000, 170, 'GT Popping & Deep Drop Snapper'],
    ['MAP_035', 'Biển Đảo Phuket — Similan', 'Phuket & Similan Reefs', 'Thailand', 8.6500, 97.6400, 150, 'Reef Popping & Sailfish Edge'],
    ['MAP_036', 'Quần Đảo Raja Ampat', 'Raja Ampat Karst Reefs', 'Indonesia', -0.5000, 130.5000, 220, 'Trophy GT & Napoleon Reef Edge'],
    ['MAP_037', 'Rạn San Hô Belize', 'Belize Barrier Reef', 'Belize', 17.2000, -87.5300, 50, 'Permit / Bonefish / Reef Barracuda']
  ]],
  // 5. North American Temperate Lakes & Rivers (12)
  ['NorthAmericaTemperate', 'North America', 0.1, 21.0, '#2e595e', [
    ['MAP_038', 'Hồ Guntersville (Alabama)', 'Lake Guntersville', 'USA', 34.4200, -86.2500, 140, 'Bass Boat + LiveScope + Frog/Texas Rig'],
    ['MAP_039', 'Hồ Okeechobee (Florida)', 'Lake Okeechobee', 'USA', 26.9400, -80.8300, 20, 'Heavy Grass Flipping Largemouth Bass'],
    ['MAP_040', 'Sông Mississippi (Lower)', 'Lower Mississippi River', 'USA', 35.1495, -90.0490, 45, 'Trophy Blue & Flathead Catfish'],
    ['MAP_041', 'Hồ Saint-Croix', 'St. Croix River & Lake', 'USA', 44.9500, -92.7600, 90, 'Smallmouth Bass / Walleye / Muskie'],
    ['MAP_042', 'San Joaquin Delta', 'California Delta', 'USA', 38.0500, -121.5500, 25, 'Tidal Largemouth & Striped Bass'],
    ['MAP_043', 'Hồ St. Clair', 'Lake St. Clair', 'USA', 42.4500, -82.6800, 30, 'Smallmouth Bass & Giant Muskie'],
    ['MAP_044', 'Hồ Fork (Texas)', 'Lake Fork', 'USA', 32.8300, -95.6000, 40, 'Submerged Timber Trophy Bass'],
    ['MAP_045', 'Hồ Erie (Western Basin)', 'Lake Erie', 'USA', 41.6800, -82.8500, 45, 'LiveScope Walleye & Smallmouth'],
    ['MAP_046', 'Hồ Champlain', 'Lake Champlain', 'USA', 44.5300, -73.3200, 180, 'Bass / Pike / Lake Trout'],
    ['MAP_047', 'Sông Fraser (BC)', 'Fraser River', 'Canada', 49.1500, -121.9500, 320, 'Giant White Sturgeon & Salmon'],
    ['MAP_048', 'Sông Trinity (Texas)', 'Trinity River', 'USA', 30.7200, -95.0800, 35, 'Trophy Alligator Gar'],
    ['MAP_049', 'Hồ Biwa (Shiga)', 'Lake Biwa', 'Japan', 35.2500, 136.1000, 220, 'World-Record Largemouth Bass Swimbait']
  ]],
  // 6. Alpine Mountain Streams & Rocky Valleys (9)
  ['AlpineMountainStream', 'Global Alpine', 0.0, 11.5, '#2b7380', [
    ['MAP_050', 'Sông Đà — Hồ Hòa Bình', 'Da River Gorge Hoa Binh', 'Vietnam', 20.8000, 105.3333, 420, 'Naraka Cliff Parkour / Sight-Cast Stream'],
    ['MAP_051', 'Suối Đá Sa Pa — Hoàng Liên', 'Hoang Lien Alpine Stream', 'Vietnam', 22.3364, 103.8438, 520, 'Mountain Stream Ultralight & Fly'],
    ['MAP_052', 'Sông Madison (Rocky Mts)', 'Madison River Montana', 'USA', 45.3500, -111.7200, 380, 'Dry Fly & Nymph Sight-Casting'],
    ['MAP_053', 'Sông Bow (Alberta)', 'Bow River Banff', 'Canada', 51.1784, -115.5708, 480, 'Brown & Rainbow Trout Streamer'],
    ['MAP_054', 'Thung Lũng Sông Soča (Alps)', 'Soca River Valley', 'Slovenia', 46.3300, 13.5500, 460, 'Crystal Emerald Marble & Brown Trout'],
    ['MAP_055', 'Sông Mataura (Nam Đảo NZ)', 'Mataura River South Island', 'New Zealand', -45.7500, 168.7500, 350, 'Stealth Sight-Cast Trophy Brown Trout'],
    ['MAP_056', 'Hồ Wakatipu & Suối Đá NZ', 'Lake Wakatipu & Dart River', 'New Zealand', -44.8500, 168.3800, 560, 'Cliff Sight-Cast Rainbow & Chinook'],
    ['MAP_057', 'Sông Kushiro (Hokkaido)', 'Hokkaido Kushiro & Akan', 'Japan', 43.4500, 144.1000, 310, 'Sakhalin Taimen & Yamame Fly'],
    ['MAP_058', 'Sông Chimehuín (Patagonia)', 'Rio Chimehuin Andes', 'Argentina', -39.9500, -71.0800, 490, 'Andean Brown Trout Fly & Spoon']
  ]],
  // 7. European Birch Lakes & Great Rivers (10)
  ['EuropeanCarpRiver', 'Europe', 0.1, 18.5, '#355447', [
    ['MAP_059', 'Hồ Chép Linear (Anh)', 'Linear Fisheries Carp Lakes', 'UK', 51.7500, -1.4300, 25, '3-Rod Carp Pod + Bite Alarm'],
    ['MAP_060', 'Hồ Rainbow (Pháp)', 'Rainbow Lake Bordeaux', 'France', 44.5500, -0.7800, 30, 'Snaggy Monster Mirror Carp'],
    ['MAP_061', 'Sông Po (Ý)', 'Po River Mantua', 'Italy', 45.0500, 10.9500, 35, 'Nocturnal Giant Wels Catfish'],
    ['MAP_062', 'Sông Ebro (Tây Ban Nha)', 'Ebro River Mequinenza', 'Spain', 41.3700, 0.3000, 180, 'Wels Catfish / Carp / Zander'],
    ['MAP_063', 'Hồ Ladoga (Nga)', 'Lake Ladoga', 'Russia', 60.8500, 31.5000, 75, 'Northern Pike / Zander / Salmon'],
    ['MAP_064', 'Hạ Lưu Sông Volga', 'Volga Delta Akhtuba', 'Russia', 46.3500, 48.0300, 20, 'Beluga / Wels / Asp / Carp'],
    ['MAP_065', 'Kênh Đào Kiel (Đức)', 'Kiel Canal', 'Germany', 54.1500, 9.5500, 25, 'Feeder Zander / Perch / Bream'],
    ['MAP_066', 'Hồ Balaton (Hungary)', 'Lake Balaton', 'Hungary', 46.8500, 17.7500, 60, 'Long-Range Carp & Zander'],
    ['MAP_067', 'Sông Danube Gorge', 'Danube Iron Gates', 'Romania', 44.6700, 22.5200, 340, 'Danube Huchen / Wels / Barbel'],
    ['MAP_068', 'Hồ Vänern (Thụy Điển)', 'Lake Vanern', 'Sweden', 58.9000, 13.5000, 80, 'Giant Pike & Landlocked Salmon']
  ]],
  // 8. Nordic Fjords & Cold Seas (7)
  ['NordicFjord', 'Northern Europe', 34.0, 7.5, '#1b3f57', [
    ['MAP_069', 'Quần Đảo Lofoten — Skårland', 'Lofoten Skarland Fjord', 'Norway', 68.2086, 13.8829, 540, 'Deep Rocky Bottom Halibut & Cod'],
    ['MAP_070', 'Đảo Sørøya (Na Uy)', 'Soroya Arctic Fjord', 'Norway', 70.5800, 22.4500, 480, 'World-Record Atlantic Cod & Halibut'],
    ['MAP_071', 'Vịnh Hẹp Westfjords (Iceland)', 'Iceland Westfjords', 'Iceland', 65.9500, -23.1500, 520, 'Wolffish / Halibut / Saithe'],
    ['MAP_072', 'Cao Nguyên & Vịnh Scotland', 'Scottish Sea Lochs', 'Scotland', 57.5000, -5.8000, 410, 'Common Skate / Conger / Sea Trout'],
    ['MAP_073', 'Biển Barents — Tromsø', 'Barents Sea Tromso', 'Norway', 69.6500, 18.9500, 490, 'Deep Jigging Halibut & Redfish'],
    ['MAP_074', 'Quần Đảo Faroe Cliffs', 'Faroe Islands Sound', 'Faroe Islands', 62.0100, -6.7700, 460, 'Deep Ling / Cod / Pollock'],
    ['MAP_075', 'Vịnh Geirangerfjord', 'Geirangerfjord', 'Norway', 62.1000, 7.0900, 620, 'Sea Trout / Coalfish / Ling']
  ]],
  // 9. Frozen Lakes & Arctic Tundra (6)
  ['ArcticIceTundra', 'Arctic / Subarctic', 0.0, 2.5, '#4b7a96', [
    ['MAP_076', 'Sông Kaniq (Alaska)', 'Kaniq River Alaska', 'USA', 59.5500, -158.9000, 220, 'Migratory King Salmon & Ice Fishing'],
    ['MAP_077', 'Hồ Great Slave (Canada)', 'Great Slave Lake', 'Canada', 62.4500, -114.3700, 90, 'Ice Shelter Lake Trout & Giant Pike'],
    ['MAP_078', 'Hồ Baikal (Siberia)', 'Lake Baikal Ice Shelf', 'Russia', 53.5500, 108.1600, 380, 'Crystal Ice Fishing Char & Grayling'],
    ['MAP_079', 'Hồ Inari (Lapland Phần Lan)', 'Lake Inari Lapland', 'Finland', 68.9500, 27.6000, 140, 'Ice Jigging Arctic Char & Whitefish'],
    ['MAP_080', 'Sông Eg-Uur (Mông Cổ)', 'Eg-Uur River Mongolia', 'Mongolia', 49.4500, 102.9500, 310, 'Trophy Siberian Taimen'],
    ['MAP_081', 'Hồ Great Bear (Canada)', 'Great Bear Lake', 'Canada', 65.9000, -121.2000, 110, 'World-Record Lake Trout & Grayling']
  ]],
  // 10. High-Surf Coastlines & Rocky Headlands (7)
  ['SurfAndRock', 'Global Coastlines', 35.0, 20.0, '#1e6378', [
    ['MAP_082', 'Ghềnh Đá Nha Trang — Mũi Né', 'Nha Trang & Mui Ne Headlands', 'Vietnam', 12.2388, 109.2100, 160, 'Rope Rock Fishing & 13ft Surfcasting'],
    ['MAP_083', 'Bãi Biển Ninety Mile (NZ)', 'Ninety Mile Beach', 'New Zealand', -34.9500, 173.1200, 85, 'Heavy Surfcasting Snapper & Kahawai'],
    ['MAP_084', 'Mũi Cape Hatteras (Mỹ)', 'Cape Hatteras Outer Banks', 'USA', 35.2500, -75.5300, 25, 'Surf Red Drum / Bluefish / Striped Bass'],
    ['MAP_085', 'Vách Đá Algarve (Bồ Đào Nha)', 'Algarve Atlantic Cliffs', 'Portugal', 37.0200, -8.9500, 140, 'Rope Cliff Rock Fishing Sea Bass'],
    ['MAP_086', 'Bờ Đá Sydney — Jervis Bay', 'Jervis Bay LBG Rocks', 'Australia', -35.0900, 150.7900, 150, 'Land-Based Game Kingfish & Tuna'],
    ['MAP_087', 'Ghềnh Đá Izu Peninsula', 'Izu Peninsula Rocky Coast', 'Japan', 34.6500, 138.9500, 210, 'Iso-Zuri Rock Fishing Seabream & GT'],
    ['MAP_088', 'Bờ Biển Skeleton Coast', 'Skeleton Coast Namibia', 'Namibia', -22.6500, 14.5200, 45, 'Heavy Surf Kob & Bronze Whaler']
  ]],
  // 11. Offshore Pelagic & Abyssal Trenches (8)
  ['OffshorePelagic', 'Open Ocean', 35.5, 24.5, '#0c3b66', [
    ['MAP_089', 'Vùng Khơi Biển Đông (Trường Sa)', 'East Sea Offshore Trench', 'Vietnam', 11.4000, 112.8000, 250, 'IGFA Trolling Yellowfin Tuna & Marlin'],
    ['MAP_090', 'Cabo San Lucas (Mexico)', 'Cabo San Lucas Bank', 'Mexico', 22.8500, -109.9000, 220, 'Striped & Blue Marlin + Roosterfish'],
    ['MAP_091', 'Kona Deep Drop (Hawaii)', 'Kona Coast Hawaii', 'USA', 19.6400, -156.0500, 450, 'Grander Blue Marlin & Ahi Tuna'],
    ['MAP_092', 'Vùng Khơi Nova Scotia', 'Nova Scotia Bluefin Grounds', 'Canada', 45.6500, -61.3500, 140, '1000lb+ Atlantic Bluefin Tuna'],
    ['MAP_093', 'Cabo Blanco (Peru)', 'Cabo Blanco Humboldt Trench', 'Peru', -4.2500, -81.2500, 280, 'World-Record Black Marlin & Swordfish'],
    ['MAP_094', 'Quần Đảo Azores Seamount', 'Azores Princess Alice Bank', 'Portugal', 38.0000, -29.3000, 320, 'Blue Marlin & Bigeye Tuna'],
    ['MAP_095', 'Bờ Biển Cairns Ribbon Reef', 'Cairns Lizard Island Trench', 'Australia', -14.7000, 145.6500, 260, 'Grander Black Marlin Trolling'],
    ['MAP_096', 'Eo Biển Gibraltar Offshore', 'Strait of Gibraltar Trench', 'Spain', 35.9500, -5.6000, 350, 'Giant Atlantic Bluefin & Swordfish']
  ]],
  // 12. Urban Harbors & Special Artificial Lakes (4)
  ['UrbanHarbor', 'Global Metro', 18.0, 21.0, '#2a4a57', [
    ['MAP_097', 'Cảng Tokyo Bay (Nhật)', 'Tokyo Bay Urban Harbor', 'Japan', 35.6200, 139.7800, 45, 'Night Street Fishing Seabass & Hairtail'],
    ['MAP_098', 'Kênh Đào Amsterdam', 'Amsterdam Urban Canals', 'Netherlands', 52.3700, 4.8900, 15, 'Street Fishing Zander / Perch / Pike'],
    ['MAP_099', 'Đập Thủy Điện Hoover — Mead', 'Lake Mead Dam Wall', 'USA', 36.0160, -114.7377, 340, 'Dam Tailrace Striped Bass & Catfish'],
    ['MAP_100', 'Đấu Trường Quốc Tế Abyssal Arena', 'International eSports Fishery', 'Global', 14.0500, 100.6000, 35, 'Competitive Tournament All-Tackle']
  ]]
];

const COPERNICUS_ATTRIBUTION = 'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved';

const csvLines = [
  'MapID,BiomeID,Region,DisplayNameVI,DisplayNameEN,Country,Lat,Lon,ElevationRangeMeters,ZScaleUE5,SalinityPPT,BaseWaterTempC,WaterTintHex,PrimaryStyle,CopernicusAttribution'
];

let mapCount = 0;
for (const [biomeId, region, sal, temp, tint, maps] of BIOME_MAPS) {
  for (const [mapId, vi, en, country, lat, lon, elevRange, style] of maps) {
    const zScale = ((100.0 * elevRange) / 512.0).toFixed(3);
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    csvLines.push([
      mapId, biomeId, esc(region), esc(vi), esc(en), esc(country),
      lat.toFixed(4), lon.toFixed(4), elevRange, zScale, sal, temp, tint,
      esc(style), esc(COPERNICUS_ATTRIBUTION)
    ].join(','));
    mapCount++;
  }
}

if (mapCount !== 100) {
  throw new Error(`Expected exactly 100 maps, got ${mapCount}`);
}

fs.writeFileSync(path.join(OUT_DIR, '100_maps_manifest.csv'), csvLines.join('\n') + '\n', 'utf8');
console.log(`SUCCESS: Generated ${allSpecies.length} species and ${mapCount} maps in ${OUT_DIR}`);
