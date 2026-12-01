package com.arinterior.designer.domain;

import java.util.List;

public record FurnitureMetadata(
        FurnitureCategory category,
        String placementType,
        List<String> supportedSurfaces,
        List<String> surfaceTypes,
        double collisionWidth,
        double collisionHeight,
        double collisionDepth
) {
}
