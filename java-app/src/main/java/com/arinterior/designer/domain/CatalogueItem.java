package com.arinterior.designer.domain;

import java.util.List;

public record CatalogueItem(
        FurnitureItem furniture,
        FurnitureMetadata metadata,
        List<FurnitureColor> colors,
        String modelUrl,
        boolean referenceModel
) {
    public String modelDisclosure() {
        if (modelUrl == null) {
            return "No 3D model · illustrative placement only";
        }
        return referenceModel
                ? "Reference 3D model · not the exact product"
                : "3D model available";
    }
}
