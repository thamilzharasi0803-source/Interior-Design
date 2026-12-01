import { getRotatedHalfExtents, itemDimensionsInMetres } from './roomCoordinates.js';

const surfaceCenter = (item) => item.pos3D || { x: 0, y: 0, z: 0, ry: 0 };

const isInsideSurface = (movingItem, surfaceItem, position) => {
  const surfacePosition = surfaceCenter(surfaceItem);
  const surfaceDimensions = itemDimensionsInMetres(surfaceItem);
  const movingExtents = getRotatedHalfExtents({ ...movingItem, pos3D: { ...position } });
  const angle = -(surfacePosition.ry || 0);
  const dx = position.x - surfacePosition.x;
  const dz = position.z - surfacePosition.z;
  const localX = dx * Math.cos(angle) - dz * Math.sin(angle);
  const localZ = dx * Math.sin(angle) + dz * Math.cos(angle);
  const surfaceScale = Number(surfaceItem.scale ?? surfaceItem.scale3D ?? 1) || 1;

  return (
    Math.abs(localX) + movingExtents.x <= (surfaceDimensions.width * surfaceScale) / 2 &&
    Math.abs(localZ) + movingExtents.z <= (surfaceDimensions.depth * surfaceScale) / 2
  );
};

const getSurfaceAttachment = (movingItem, items, position) => {
  const supportedSurfaces = movingItem.supportedSurfaces || [];
  for (const surfaceItem of items) {
    if (surfaceItem.instanceId === movingItem.instanceId) continue;
    const surfaceType = (surfaceItem.surfaceTypes || []).find((type) => supportedSurfaces.includes(type));
    if (!surfaceType || !isInsideSurface(movingItem, surfaceItem, position)) continue;

    const targetPosition = surfaceCenter(surfaceItem);
    const surfaceHeight = itemDimensionsInMetres(surfaceItem).height *
      (Number(surfaceItem.scale ?? surfaceItem.scale3D ?? 1) || 1);
    return {
      position: {
        ...position,
        y: (targetPosition.y || 0) + surfaceHeight,
      },
      attachment: {
        targetInstanceId: surfaceItem.instanceId,
        surfaceType,
      },
    };
  }
  return null;
};

const getWallAttachment = (item, position, roomDimensions) => {
  if (!(item.supportedSurfaces || []).includes('WALL')) return null;
  const candidates = [
    { wall: 'north', distance: Math.abs(position.z + roomDimensions.length / 2), x: position.x, z: -roomDimensions.length / 2 + 0.06, ry: 0 },
    { wall: 'south', distance: Math.abs(position.z - roomDimensions.length / 2), x: position.x, z: roomDimensions.length / 2 - 0.06, ry: Math.PI },
    { wall: 'west', distance: Math.abs(position.x + roomDimensions.width / 2), x: -roomDimensions.width / 2 + 0.06, z: position.z, ry: Math.PI / 2 },
    { wall: 'east', distance: Math.abs(position.x - roomDimensions.width / 2), x: roomDimensions.width / 2 - 0.06, z: position.z, ry: -Math.PI / 2 },
  ].sort((a, b) => a.distance - b.distance);
  const wall = candidates[0];
  if (wall.distance > 0.75) return null;
  const clampedAlongWall = wall.wall === 'north' || wall.wall === 'south'
    ? Math.max(-roomDimensions.width / 2, Math.min(roomDimensions.width / 2, wall.x))
    : Math.max(-roomDimensions.length / 2, Math.min(roomDimensions.length / 2, wall.z));

  return {
    position: {
      ...position,
      x: wall.wall === 'west' || wall.wall === 'east' ? wall.x : clampedAlongWall,
      z: wall.wall === 'north' || wall.wall === 'south' ? wall.z : clampedAlongWall,
      y: Math.max(0.1, position.y || 1.5),
      ry: wall.ry,
    },
    attachment: { targetInstanceId: `wall-${wall.wall}`, surfaceType: 'WALL' },
  };
};

const getCeilingAttachment = (item, position, roomDimensions) => {
  if (!(item.supportedSurfaces || []).includes('CEILING')) return null;
  const ceilingHeight = Number(roomDimensions.wallHeight) || 2.6;
  return {
    position: { ...position, y: Math.max(0, ceilingHeight - itemDimensionsInMetres(item).height) },
    attachment: { targetInstanceId: 'ceiling', surfaceType: 'CEILING' },
  };
};

const getFloorEdgeAlignment = (item, position, roomDimensions) => {
  const halfExtents = getRotatedHalfExtents({ ...item, pos3D: { ...position } });
  const roomLength = roomDimensions.length || roomDimensions.depth;
  const threshold = 0.3;
  const corners = [
    { x: -roomDimensions.width / 2 + halfExtents.x, z: -roomLength / 2 + halfExtents.z },
    { x: roomDimensions.width / 2 - halfExtents.x, z: -roomLength / 2 + halfExtents.z },
    { x: -roomDimensions.width / 2 + halfExtents.x, z: roomLength / 2 - halfExtents.z },
    { x: roomDimensions.width / 2 - halfExtents.x, z: roomLength / 2 - halfExtents.z },
  ].map((corner) => ({
    ...corner,
    distance: Math.hypot(position.x - corner.x, position.z - corner.z),
  })).sort((a, b) => a.distance - b.distance);

  if (corners[0].distance <= threshold) {
    return {
      position: { ...position, x: corners[0].x, z: corners[0].z },
      alignment: 'corner',
    };
  }

  const walls = [
    { x: position.x, z: -roomLength / 2 + halfExtents.z, distance: Math.abs(position.z - (-roomLength / 2 + halfExtents.z)) },
    { x: position.x, z: roomLength / 2 - halfExtents.z, distance: Math.abs(position.z - (roomLength / 2 - halfExtents.z)) },
    { x: -roomDimensions.width / 2 + halfExtents.x, z: position.z, distance: Math.abs(position.x - (-roomDimensions.width / 2 + halfExtents.x)) },
    { x: roomDimensions.width / 2 - halfExtents.x, z: position.z, distance: Math.abs(position.x - (roomDimensions.width / 2 - halfExtents.x)) },
  ].sort((a, b) => a.distance - b.distance);

  if (walls[0].distance <= threshold) {
    return { position: { ...position, x: walls[0].x, z: walls[0].z }, alignment: 'wall' };
  }
  return null;
};

export const getPlacementWarnings = (item, items, position, roomDimensions, attachment = null) => {
  const warnings = [];
  if (!attachment && item.placementType !== 'FLOOR' && !(item.supportedSurfaces || []).includes('FLOOR')) {
    warnings.push({
      type: 'incompatible-surface',
      message: `Place this item on a compatible ${item.placementType?.toLowerCase() || 'surface'}.`,
    });
  }
  if (!attachment && position.y > 0.02 && (item.supportedSurfaces || []).includes('FLOOR')) {
    warnings.push({ type: 'unsupported-elevation', message: 'Object is elevated without a supporting surface.' });
  }
  const halfExtents = getRotatedHalfExtents({ ...item, pos3D: { ...position } });
  const roomLength = roomDimensions.length || roomDimensions.depth;
  const outOfBounds =
    position.x - halfExtents.x < -roomDimensions.width / 2 ||
    position.x + halfExtents.x > roomDimensions.width / 2 ||
    position.z - halfExtents.z < -roomLength / 2 ||
    position.z + halfExtents.z > roomLength / 2;
  if (outOfBounds) warnings.push({ type: 'room-boundary', message: 'Object extends beyond the room boundary.' });

  const minY = position.y || 0;
  const maxY = minY + itemDimensionsInMetres(item).height * (Number(item.scale ?? item.scale3D ?? 1) || 1);
  for (const other of items) {
    if (other.instanceId === item.instanceId || other.instanceId === attachment?.targetInstanceId) continue;
    const otherPosition = surfaceCenter(other);
    const otherHalfExtents = getRotatedHalfExtents({ ...other, pos3D: { ...otherPosition } });
    const otherMinY = otherPosition.y || 0;
    const otherMaxY = otherMinY + itemDimensionsInMetres(other).height * (Number(other.scale ?? other.scale3D ?? 1) || 1);
    const overlaps =
      Math.abs(position.x - otherPosition.x) < halfExtents.x + otherHalfExtents.x &&
      Math.abs(position.z - otherPosition.z) < halfExtents.z + otherHalfExtents.z &&
      minY < otherMaxY && maxY > otherMinY;
    if (overlaps) {
      warnings.push({ type: 'collision', itemId: other.instanceId, message: `Overlaps ${other.name || 'another object'}.` });
    }
  }
  return warnings;
};

export const computePlacement = ({
  item,
  items,
  desiredPosition,
  roomDimensions,
  snapEnabled = true,
  gridSize = 0.1,
}) => {
  const roomLength = roomDimensions.length || roomDimensions.depth;
  let position = { ...desiredPosition };
  let attachment = null;
  let alignment = null;

  if (snapEnabled) {
    const surfacePlacement = getSurfaceAttachment(item, items, position);
    if (surfacePlacement) {
      position = surfacePlacement.position;
      attachment = surfacePlacement.attachment;
    } else {
      const specialPlacement = getWallAttachment(item, position, { ...roomDimensions, length: roomLength }) ||
        getCeilingAttachment(item, position, roomDimensions);
      if (specialPlacement) {
        position = specialPlacement.position;
        attachment = specialPlacement.attachment;
      } else {
        position.y = 0;
        if (gridSize > 0) {
          position.x = Math.round(position.x / gridSize) * gridSize;
          position.z = Math.round(position.z / gridSize) * gridSize;
        }
        if ((item.supportedSurfaces || []).includes('FLOOR')) {
          const edgeAlignment = getFloorEdgeAlignment(item, position, roomDimensions);
          if (edgeAlignment) {
            position = edgeAlignment.position;
            alignment = edgeAlignment.alignment;
          }
        }
      }
    }
  }

  position.y = Math.max(0, position.y || 0);
  const warnings = getPlacementWarnings(item, items, position, roomDimensions, attachment);

  return { position, attachment, alignment, warnings };
};
