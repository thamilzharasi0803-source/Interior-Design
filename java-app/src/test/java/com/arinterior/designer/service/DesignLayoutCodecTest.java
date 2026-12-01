package com.arinterior.designer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.arinterior.designer.domain.DesignLayout;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class DesignLayoutCodecTest {
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final DesignLayoutCodec codec = new DesignLayoutCodec(objectMapper);

    @Test
    void roundTripsVersionThreeFieldsAndFurnitureTransforms() throws Exception {
        var source = objectMapper.readTree("""
                {
                  "version": 3,
                  "items": [{"furnitureId":"chair-1","position":{"x":1.2,"z":2.4},"rotation":90,
                    "scale":1.1,"elevation":0.2,"surfaceAttachment":{"type":"TABLETOP"},
                    "color":"olive","material":"wood"}],
                  "roomDimensions":{"width":5,"length":6},
                  "roomSettings":{"wallColor":"#f7f5f0","floorMaterial":"oak"},
                  "comparisonSnapshots":{"original":{"items":[]},"redesign":null}
                }
                """);

        DesignLayout decoded = codec.decode(source.toString());
        var encoded = objectMapper.readTree(codec.encode(decoded));

        assertThat(encoded).isEqualTo(source);
    }

    @Test
    void acceptsLegacyArrayAndVersionTwoEnvelope() throws Exception {
        var legacyArray = objectMapper.readTree("[{\"id\":\"legacy-item\"}]");
        var versionTwo = objectMapper.readTree("""
                {"version":2,"items":[{"id":"v2-item"}],"roomDimensions":{"width":4}}
                """);

        assertThat(codec.decode(legacyArray.toString()).placedItems()).isEqualTo(legacyArray);
        assertThat(codec.decode(versionTwo.toString()).placedItems()).isEqualTo(versionTwo.path("items"));
        assertThat(codec.decode(versionTwo.toString()).roomDimensions()).isEqualTo(versionTwo.path("roomDimensions"));
    }

    @Test
    void rejectsUnsupportedLayoutsAndNonArrayItems() throws Exception {
        assertThatThrownBy(() -> codec.decode("{\"version\":3,\"items\":{}}"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("unsupported format");

        var nonArray = new DesignLayout(objectMapper.readTree("{}"), null, null, null);
        assertThatThrownBy(() -> codec.encode(nonArray))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must be an array");
    }
}
