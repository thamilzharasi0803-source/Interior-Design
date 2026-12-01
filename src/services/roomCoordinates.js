export const PLAN_WIDTH = 720;
export const PLAN_HEIGHT = 540;

const getRoomLength = (roomDimensions) => roomDimensions.length || roomDimensions.depth;

const getScale = (item) => Number(item?.scale ?? item?.scale3D ?? 1) || 1;

export const planToWorld = (item, roomDimensions) => {
  const width = Number(item.width) || 100;
  const depth = Number(item.height) || 60;
  const scale = getScale(item);

  return {
    x: ((Number(item.x ?? PLAN_WIDTH / 2) + (width * scale) / 2 - PLAN_WIDTH / 2) / PLAN_WIDTH) * roomDimensions.width,
    y: Number(item.elevation ?? item.pos3D?.y) || 0,
    z: ((Number(item.y ?? PLAN_HEIGHT / 2) + (depth * scale) / 2 - PLAN_HEIGHT / 2) / PLAN_HEIGHT) * getRoomLength(roomDimensions),
    ry: ((Number(item.rotation) || 0) * Math.PI) / 180,
  };
};

export const worldToPlan = (position, roomDimensions, item) => {
  const scale = getScale(item);
  const width = Number(item.width) || 100;
  const depth = Number(item.height) || 60;

  return {
    x: Math.round(PLAN_WIDTH / 2 + (position.x / roomDimensions.width) * PLAN_WIDTH - (width * scale) / 2),
    y: Math.round(PLAN_HEIGHT / 2 + (position.z / getRoomLength(roomDimensions)) * PLAN_HEIGHT - (depth * scale) / 2),
  };
};

export const itemDimensionsInMetres = (item) => {
  const dimensions = item.collisionDimensions || {};
  const productDimensions = item.dimensions || {};
  return {
    width: Number(dimensions.width) || (Number(productDimensions.width) || 100) / 100,
    height: Number(dimensions.height) || (Number(productDimensions.height) || 70) / 100,
    depth: Number(dimensions.depth) || (Number(productDimensions.depth) || 60) / 100,
  };
};

export const getRotatedHalfExtents = (item) => {
  const dimensions = itemDimensionsInMetres(item);
  const scale = getScale(item);
  const angle = Number(item.pos3D?.ry ?? ((Number(item.rotation) || 0) * Math.PI) / 180);
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));

  return {
    x: (cos * dimensions.width + sin * dimensions.depth) * scale / 2,
    z: (sin * dimensions.width + cos * dimensions.depth) * scale / 2,
    y: dimensions.height * scale / 2,
  };
};

export const clampWorldPosition = (position, item, roomDimensions) => {
  const halfExtents = getRotatedHalfExtents({ ...item, pos3D: { ...item.pos3D, ry: position.ry } });
  return {
    ...position,
    x: Math.max(-roomDimensions.width / 2 + halfExtents.x, Math.min(roomDimensions.width / 2 - halfExtents.x, position.x)),
    z: Math.max(-getRoomLength(roomDimensions) / 2 + halfExtents.z, Math.min(getRoomLength(roomDimensions) / 2 - halfExtents.z, position.z)),
  };
};

export const clampPlanPosition = (item, roomDimensions) => {
  const scale = getScale(item);
  const width = (Number(item.width) || 100) * scale;
  const height = (Number(item.height) || 60) * scale;
  return {
    x: Math.max(0, Math.min(PLAN_WIDTH - width, Number(item.x) || 0)),
    y: Math.max(0, Math.min(PLAN_HEIGHT - height, Number(item.y) || 0)),
  };
};
