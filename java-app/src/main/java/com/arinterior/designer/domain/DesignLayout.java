package com.arinterior.designer.domain;

import com.fasterxml.jackson.databind.JsonNode;

public record DesignLayout(
        JsonNode placedItems,
        JsonNode roomDimensions,
        JsonNode roomSettings,
        JsonNode comparisonSnapshots
) {
}
