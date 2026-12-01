export const ROOM_PRESETS = Object.freeze({
  'Living Room': {
    width: 6.5,
    length: 5.0,
    wallHeight: 2.8,
    wallColor: '#F7F5F0',
    floorMaterial: 'oak',
    wallTexture: 'plaster',
  },
  Bedroom: {
    width: 5.5,
    length: 4.8,
    wallHeight: 2.6,
    wallColor: '#EDE8E0',
    floorMaterial: 'oak',
    wallTexture: 'linen',
  },
  'Dining Room': {
    width: 5.0,
    length: 4.2,
    wallHeight: 2.8,
    wallColor: '#F0EDE6',
    floorMaterial: 'oak',
    wallTexture: 'plaster',
  },
  Office: {
    width: 4.5,
    length: 4.0,
    wallHeight: 2.6,
    wallColor: '#EAE5DC',
    floorMaterial: 'oak',
    wallTexture: 'smooth',
  },
  Bathroom: {
    width: 3.2,
    length: 2.8,
    wallHeight: 2.5,
    wallColor: '#F7F5F0',
    floorMaterial: 'stone',
    wallTexture: 'tile',
  },
  'Guest Room': {
    width: 4.2,
    length: 3.8,
    wallHeight: 2.6,
    wallColor: '#F3EFE8',
    floorMaterial: 'oak',
    wallTexture: 'linen',
  },
});

export const DEFAULT_ROOM_SETTINGS = Object.freeze({
  wallColor: '#F7F5F0',
  floorMaterial: 'oak',
  wallTexture: 'plaster',
  environment: 'day',
  lighting: { intensity: 1, temperature: 'warm' },
  snapEnabled: true,
  gridSize: 0.1,
  openings: [],
});

export const FLOOR_MATERIALS = Object.freeze({
  oak: { label: 'Natural oak', color: '#D4C4A8', roughness: 0.85 },
  stone: { label: 'Limestone', color: '#C6C2B8', roughness: 0.9 },
  tile: { label: 'Ceramic tile', color: '#D9D5CC', roughness: 0.55 },
  carpet: { label: 'Woven carpet', color: '#C9C0B5', roughness: 1 },
  concrete: { label: 'Soft concrete', color: '#AAA9A3', roughness: 0.95 },
});

export const WALL_TEXTURES = Object.freeze({
  smooth: 'Smooth',
  plaster: 'Lime plaster',
  linen: 'Linen weave',
  tile: 'Ceramic tile',
});

export const getRoomPreset = (roomType) => ROOM_PRESETS[roomType] || ROOM_PRESETS['Living Room'];

export const getRoomSettingsForPreset = (roomType) => {
  const preset = getRoomPreset(roomType);
  return {
    ...DEFAULT_ROOM_SETTINGS,
    wallColor: preset.wallColor,
    floorMaterial: preset.floorMaterial,
    wallTexture: preset.wallTexture,
    lighting: { ...DEFAULT_ROOM_SETTINGS.lighting },
    openings: [],
  };
};
