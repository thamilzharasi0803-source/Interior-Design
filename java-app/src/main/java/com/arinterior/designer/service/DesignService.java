package com.arinterior.designer.service;

import com.arinterior.designer.domain.DesignLayout;
import com.arinterior.designer.domain.RoomDesign;
import com.arinterior.designer.persistence.DesignRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class DesignService {
    private static final String DEFAULT_THUMBNAIL =
            "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80";
    private final DesignRepository designs;
    private final DesignLayoutCodec layoutCodec;

    public DesignService(DesignRepository designs, DesignLayoutCodec layoutCodec) {
        this.designs = designs;
        this.layoutCodec = layoutCodec;
    }

    public List<RoomDesign> findAllForUser(String userId) {
        return designs.findAllForUser(userId);
    }

    public Optional<RoomDesign> findOwnedById(String id, String userId) {
        return designs.findOwnedById(id, userId);
    }

    public RoomDesign create(String userId, String name, String roomType) {
        String normalizedName = requireName(name);
        String type = roomType == null || roomType.isBlank() ? "Living Room" : roomType.trim();
        String now = Instant.now().toString();
        RoomDesign design = new RoomDesign(
                UUID.randomUUID().toString(),
                userId,
                normalizedName,
                type,
                layoutCodec.encode(layoutCodec.emptyLayout()),
                DEFAULT_THUMBNAIL,
                now,
                now
        );
        designs.insert(design);
        return design;
    }

    public Optional<RoomDesign> renameOwned(String id, String userId, String name) {
        String normalizedName = requireName(name);
        return designs.findOwnedById(id, userId).flatMap(existing -> {
            RoomDesign updated = new RoomDesign(
                    existing.id(),
                    existing.userId(),
                    normalizedName,
                    existing.roomType(),
                    existing.furnitureItems(),
                    existing.thumbnail(),
                    existing.createdAt(),
                    Instant.now().toString()
            );
            return designs.updateOwned(updated) ? Optional.of(updated) : Optional.empty();
        });
    }

    public Optional<RoomDesign> duplicateOwned(String id, String userId) {
        return designs.findOwnedById(id, userId).map(existing -> {
            DesignLayout layout = layoutCodec.decode(existing.furnitureItems());
            String now = Instant.now().toString();
            RoomDesign duplicate = new RoomDesign(
                    UUID.randomUUID().toString(),
                    userId,
                    existing.designName() + " (Copy)",
                    existing.roomType(),
                    layoutCodec.encode(layout),
                    existing.thumbnail(),
                    now,
                    now
            );
            designs.insert(duplicate);
            return duplicate;
        });
    }

    public boolean deleteOwned(String id, String userId) {
        return designs.deleteOwned(id, userId);
    }

    public DesignLayout decodeLayout(RoomDesign design) {
        return layoutCodec.decode(design.furnitureItems());
    }

    public Optional<RoomDesign> updateLayoutOwned(
            String id,
            String userId,
            JsonNode items,
            JsonNode roomDimensions,
            JsonNode roomSettings,
            JsonNode comparisonSnapshots
    ) {
        return designs.findOwnedById(id, userId).flatMap(existing -> {
            String serialized = layoutCodec.encode(new DesignLayout(
                    items,
                    roomDimensions,
                    roomSettings,
                    comparisonSnapshots
            ));
            RoomDesign updated = new RoomDesign(
                    existing.id(),
                    existing.userId(),
                    existing.designName(),
                    existing.roomType(),
                    serialized,
                    existing.thumbnail(),
                    existing.createdAt(),
                    Instant.now().toString()
            );
            return designs.updateOwned(updated) ? Optional.of(updated) : Optional.empty();
        });
    }

    private String requireName(String name) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Design name is required.");
        }
        return name.trim();
    }
}
