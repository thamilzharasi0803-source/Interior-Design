package com.arinterior.designer.domain;

public record RoomDesign(
        String id,
        String userId,
        String designName,
        String roomType,
        String furnitureItems,
        String thumbnail,
        String createdAt,
        String updatedAt
) {
}
