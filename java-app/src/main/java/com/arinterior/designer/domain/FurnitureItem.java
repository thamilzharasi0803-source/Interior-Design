package com.arinterior.designer.domain;

public record FurnitureItem(
        String id,
        String name,
        String description,
        String category,
        double price,
        String imageUrl,
        String modelUrl,
        double width,
        double height,
        double depth,
        String availableColors,
        String designer,
        String material,
        String shape,
        boolean featured,
        boolean isNew,
        double rating,
        int reviewsCount,
        String createdAt
) {
}
