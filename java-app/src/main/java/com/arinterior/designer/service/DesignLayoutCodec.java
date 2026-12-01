package com.arinterior.designer.service;

import com.arinterior.designer.domain.DesignLayout;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import org.springframework.stereotype.Component;

@Component
public class DesignLayoutCodec {
    private final ObjectMapper objectMapper;

    public DesignLayoutCodec(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public DesignLayout decode(String source) {
        if (source == null || source.isBlank()) {
            return emptyLayout();
        }
        try {
            JsonNode root = objectMapper.readTree(source);
            if (root.isArray()) {
                return new DesignLayout(root, null, null, null);
            }
            if (root.isObject() && root.path("items").isArray()) {
                return new DesignLayout(
                        root.path("items"),
                        nullableField(root, "roomDimensions"),
                        nullableField(root, "roomSettings"),
                        nullableField(root, "comparisonSnapshots")
                );
            }
            if (root.isObject() && root.path("furnitureItems").isArray()) {
                return new DesignLayout(root.path("furnitureItems"), null, null, null);
            }
            throw new IllegalArgumentException("Saved furniture layout has an unsupported format.");
        } catch (IOException exception) {
            throw new IllegalArgumentException("Saved furniture layout contains invalid JSON.", exception);
        }
    }

    public String encode(DesignLayout layout) {
        JsonNode items = layout == null ? null : layout.placedItems();
        if (items == null) {
            items = objectMapper.createArrayNode();
        }
        if (!items.isArray()) {
            throw new IllegalArgumentException("Furniture layout must be an array.");
        }

        ObjectNode envelope = objectMapper.createObjectNode();
        envelope.put("version", 3);
        envelope.set("items", items);
        envelope.set("roomDimensions", nullable(layout == null ? null : layout.roomDimensions()));
        envelope.set("roomSettings", nullable(layout == null ? null : layout.roomSettings()));
        envelope.set("comparisonSnapshots", nullable(layout == null ? null : layout.comparisonSnapshots()));
        try {
            return objectMapper.writeValueAsString(envelope);
        } catch (IOException exception) {
            throw new IllegalStateException("Could not serialize saved furniture layout.", exception);
        }
    }

    public DesignLayout emptyLayout() {
        ArrayNode items = objectMapper.createArrayNode();
        return new DesignLayout(items, null, null, null);
    }

    private JsonNode nullableField(JsonNode object, String field) {
        JsonNode value = object.get(field);
        return value == null || value.isNull() ? null : value;
    }

    private JsonNode nullable(JsonNode value) {
        return value == null ? objectMapper.nullNode() : value;
    }
}
