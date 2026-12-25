import type { LandmarkId } from "./landmarks";

export type BoardTileKind = "corner" | "property" | "chance" | "stop";
export type BoardSide = "south" | "west" | "north" | "east";

export interface BoardTile {
  index: number;
  id: string;
  name: string;
  /** Short uppercase label printed on the 3D Monopoly board tile. */
  shortName: string;
  kind: BoardTileKind;
  side: BoardSide;
  /** Center of the walkable tile on the board (x, z). */
  position: readonly [number, number];
  /** Color band or accent color for the tile. */
  color: string;
  /** Optional playful Monopoly price or tag printed on the tile. */
  tag: string;
  /** Fun Jogja description shown when landing on non-property tiles. */
  flavor: string;
  /** Wired to one of the 5 playable portfolio mini-games when kind === "property". */
  landmarkId?: LandmarkId;
}

export interface ChanceCard {
  title: string;
  body: string;
  badge: string;
}

/** Half-size of the walkable square Monopoly board. */
export const BOARD_HALF = 12.6;
/** Centerline distance from (0, 0) Tugu Jogja to each of the 4 perimeter streets. */
export const TRACK_R = 9.6;
/** Size of each square Monopoly tile (leaving crisp street lines between tiles). */
export const TILE_SIZE = 4.55;

/**
 * 16-tile clockwise Yogyakarta Monopoly loop centered around Tugu Jogja (0, 0).
 * Starts at the South-East corner (Titik Nol / START) and wraps South -> West -> North -> East.
 * North is -z. Places sit roughly where they really are relative to Tugu: the Malioboro axis
 * (Stasiun Tugu, Malioboro, Titik Nol, Keraton, Alun-Alun Kidul) to the south, Pasar Kranggan to
 * the west, UGM, Jl. Kaliurang and Monjali to the north, and Kotabaru and Museum Batik to the east.
 */
export const BOARD_TILES: readonly BoardTile[] = [
  // ---- SOUTH STREET (East -> West) ----
  {
    index: 0,
    id: "titik-nol",
    name: "Titik Nol Kilometer · START",
    shortName: "START\nTITIK NOL",
    kind: "corner",
    side: "south",
    position: [9.6, 9.6],
    color: "#00b06f",
    tag: "GO →",
    flavor: "Kilometer Zero of Yogyakarta, where Malioboro meets the Keraton axis. Roll the dice or stroll clockwise around Tugu Jogja.",
  },
  {
    index: 1,
    id: "malioboro",
    name: "Jl. Malioboro",
    shortName: "JL.\nMALIOBORO",
    kind: "property",
    side: "south",
    position: [4.8, 9.6],
    color: "#f2a65a",
    tag: "PROJECTS",
    flavor: "Yogyakarta's famous shopping street under its green street sign, home to Diayu's featured builds.",
    landmarkId: "projects",
  },
  {
    index: 2,
    id: "stasiun-tugu",
    name: "Stasiun Tugu",
    shortName: "STASIUN\nTUGU",
    kind: "stop",
    side: "south",
    position: [0, 9.6],
    color: "#3b82f6",
    tag: "STATION",
    flavor: "Yogyakarta's main railway station, opened in 1887, a short walk south of Tugu at the top of Malioboro.",
  },
  {
    index: 3,
    id: "kopi-joss",
    name: "Angkringan Kopi Joss",
    shortName: "KOPI JOSS",
    kind: "stop",
    side: "south",
    position: [-4.8, 9.6],
    color: "#b88454",
    tag: "ANGKRINGAN",
    flavor: "Coffee with a glowing charcoal dropped in, and nasi kucing by the tracks behind Stasiun Tugu. Fuel up before your next mini-game!",
  },

  // ---- WEST STREET (South -> North) ----
  {
    index: 4,
    id: "alun-alun-kidul",
    name: "Alun-Alun Kidul",
    shortName: "ALUN-ALUN\nKIDUL",
    kind: "corner",
    side: "west",
    position: [-9.6, 9.6],
    color: "#10b981",
    tag: "FREE PARKING",
    flavor: "The southern square behind the Keraton: walk blindfolded between the twin banyan trees (Masangin) and ride the glowing pedal cars.",
  },
  {
    index: 5,
    id: "keraton",
    name: "Keraton Yogyakarta",
    shortName: "KERATON",
    kind: "property",
    side: "west",
    position: [-9.6, 4.8],
    color: "#e8c35a",
    tag: "AWARDS",
    flavor: "The Sultan's palace and its royal joglo pavilions, celebrating Diayu's awards and competition milestones.",
    landmarkId: "awards",
  },
  {
    index: 6,
    id: "taman-sari",
    name: "Taman Sari",
    shortName: "TAMAN SARI",
    kind: "stop",
    side: "west",
    position: [-9.6, 0],
    color: "#38bdf8",
    tag: "WATER CASTLE",
    flavor: "The 18th-century royal water castle west of the Keraton, with its carved gateway and Umbul Pasiraman bathing pools.",
  },
  {
    index: 7,
    id: "pasar-kranggan",
    name: "Pasar Kranggan",
    shortName: "PASAR\nKRANGGAN",
    kind: "stop",
    side: "west",
    position: [-9.6, -4.8],
    color: "#ef4444",
    tag: "MARKET",
    flavor: "The traditional market just west of Tugu, busy from dawn with jajan pasar, spices and fresh flowers.",
  },

  // ---- NORTH STREET (West -> East) ----
  {
    index: 8,
    id: "monjali",
    name: "Monumen Jogja Kembali",
    shortName: "MONJALI",
    kind: "corner",
    side: "north",
    position: [-9.6, -9.6],
    color: "#64748b",
    tag: "REST STOP",
    flavor: "The cone-shaped Monjali monument up north on the Merapi axis, built to remember Yogyakarta's 1949 return as the capital.",
  },
  {
    index: 9,
    id: "chance-1",
    name: "Kartu Kejutan!",
    shortName: "KEJUTAN ?",
    kind: "chance",
    side: "north",
    position: [-4.8, -9.6],
    color: "#f59e0b",
    tag: "CHANCE",
    flavor: "Draw a surprise Yogyakarta & portfolio trivia card!",
  },
  {
    index: 10,
    id: "ugm",
    name: "UGM Bulaksumur",
    shortName: "UGM",
    kind: "property",
    side: "north",
    position: [0, -9.6],
    color: "#6fb7d8",
    tag: "TECH",
    flavor: "The Balairung of Universitas Gadjah Mada, north of Tugu, standing in for Diayu's tech stack.",
    landmarkId: "tech",
  },
  {
    index: 11,
    id: "kaliurang",
    name: "Jl. Kaliurang",
    shortName: "JL.\nKALIURANG",
    kind: "stop",
    side: "north",
    position: [4.8, -9.6],
    color: "#8b5cf6",
    tag: "CAFE LANE",
    flavor: "The long road north past UGM, lined with study cafés and pointing straight at Mount Merapi.",
  },

  // ---- EAST STREET (North -> South) ----
  {
    index: 12,
    id: "kotabaru",
    name: "Kotabaru",
    shortName: "KOTABARU",
    kind: "corner",
    side: "east",
    position: [9.6, -9.6],
    color: "#0ea5e9",
    tag: "HERITAGE",
    flavor: "Leafy Dutch-era garden district east of Tugu, full of Indies-style villas with red tile roofs.",
  },
  {
    index: 13,
    id: "chance-2",
    name: "Kartu Kejutan!",
    shortName: "KEJUTAN ?",
    kind: "chance",
    side: "east",
    position: [9.6, -4.8],
    color: "#f59e0b",
    tag: "CHANCE",
    flavor: "Draw a surprise Yogyakarta & portfolio trivia card!",
  },
  {
    index: 14,
    id: "museum-batik",
    name: "Museum Batik",
    shortName: "MUSEUM\nBATIK",
    kind: "property",
    side: "east",
    position: [9.6, 0],
    color: "#e47a8c",
    tag: "DESIGN",
    flavor: "Museum Batik Yogyakarta on Jl. Dr. Sutomo: centuries of batik colours, home to Diayu's visual design wins.",
    landmarkId: "design",
  },
  {
    index: 15,
    id: "kantor-pos",
    name: "Kantor Pos Besar",
    shortName: "KANTOR POS",
    kind: "property",
    side: "east",
    position: [9.6, 4.8],
    color: "#8ccf8a",
    tag: "CONTACT",
    flavor: "The 1910 colonial post office on the corner of Titik Nol. Send a letter to say hello to Diayu!",
    landmarkId: "contact",
  },
];

export const CHANCE_CARDS: readonly ChanceCard[] = [
  {
    title: "Tugu Jogja Sunrise",
    body: "The golden tip of Tugu Pal Putih catches the morning light — fun fact: Tugu sits on the imaginary axis from Merapi to Parangtritis!",
    badge: "Jogja Lore",
  },
  {
    title: "Gudeg & Late-Night Deploy",
    body: "Powered by warm gudeg and clean TypeScript — zero runtime errors on your next roll!",
    badge: "Dev Boost",
  },
  {
    title: "Beringin Kembar Wish",
    body: "Walked straight between the Twin Banyan Trees at Alun-Alun Kidul! Your next mini-game is blessed with good luck.",
    badge: "Lucky Roll",
  },
  {
    title: "Malioboro Street Busker",
    body: "Acoustic guitar fills the evening breeze along Jl. Malioboro. Take a moment to admire the 3D city from 1st-person POV (press V)!",
    badge: "City Tip",
  },
  {
    title: "Batik Color Inspiration",
    body: "Warm sogan brown, indigo, and cream from Pasar Beringharjo inspired this studio's visual storytelling.",
    badge: "Design Note",
  },
  {
    title: "Kopi Joss Energy",
    body: "Hot kopi joss with a glowing charcoal, right behind Stasiun Tugu! Hold Shift while strolling to sprint around Yogyakarta.",
    badge: "Speed Tip",
  },
];

/** Returns the index of the Monopoly tile closest to world position (x, z). */
export function getNearestTileIndex(x: number, z: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (const tile of BOARD_TILES) {
    const d = Math.hypot(x - tile.position[0], z - tile.position[1]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = tile.index;
    }
  }
  return bestIdx;
}

/** Returns the property BoardTile for a given LandmarkId. */
export function getTileForLandmark(id: LandmarkId): BoardTile {
  const tile = BOARD_TILES.find((t) => t.landmarkId === id);
  if (!tile) {
    throw new Error(`No board tile mapped for landmark "${id}"`);
  }
  return tile;
}
