package com.arinterior.designer.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.arinterior.designer.persistence.DesignRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

class DesignServiceCompatibilityTest {
    @TempDir
    Path tempDirectory;

    @Test
    void preservesExistingDesignsAndEnforcesOwnershipForCrudOnCopiedDatabase() throws Exception {
        String databasePath = System.getenv("AR_DESIGNER_DB_PATH");
        Assumptions.assumeTrue(databasePath != null && Files.isRegularFile(Path.of(databasePath)));

        Path copiedDatabase = tempDirectory.resolve("design-service-test.db");
        Files.copy(Path.of(databasePath), copiedDatabase);
        var dataSource = new DriverManagerDataSource("jdbc:sqlite:" + copiedDatabase);
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        String userId = jdbc.queryForObject("SELECT id FROM users ORDER BY id LIMIT 1", String.class);
        DesignService service = new DesignService(
                new DesignRepository(jdbc),
                new DesignLayoutCodec(new ObjectMapper())
        );
        int initialCount = service.findAllForUser(userId).size();

        var created = service.create(userId, "  Java test room  ", "Living Room");
        var renamed = service.renameOwned(created.id(), userId, "Updated Java test room").orElseThrow();
        var duplicate = service.duplicateOwned(created.id(), userId).orElseThrow();

        assertThat(renamed.designName()).isEqualTo("Updated Java test room");
        assertThat(duplicate.designName()).isEqualTo("Updated Java test room (Copy)");
        assertThat(service.findAllForUser(userId)).hasSize(initialCount + 2);

        var items = new ObjectMapper().readTree("""
                [{"furnitureId":"item-1","rotation":45,"scale":1.2,"elevation":0.1,
                  "surfaceAttachment":{"type":"TABLETOP"},"color":"olive","material":"wood"}]
                """);
        service.updateLayoutOwned(
                created.id(),
                userId,
                items,
                new ObjectMapper().readTree("{\"width\":5,\"length\":6}"),
                new ObjectMapper().readTree("{\"wallColor\":\"#f7f5f0\"}"),
                new ObjectMapper().readTree("{\"original\":null,\"redesign\":null}")
        ).orElseThrow();
        var reopened = service.findOwnedById(created.id(), userId).orElseThrow();
        assertThat(service.decodeLayout(reopened).placedItems()).isEqualTo(items);
        assertThat(service.decodeLayout(reopened).roomDimensions().path("width").asInt()).isEqualTo(5);

        String otherUser = "not-the-owner";
        assertThat(service.findOwnedById(created.id(), otherUser)).isEmpty();
        assertThat(service.renameOwned(created.id(), otherUser, "Unauthorized")).isEmpty();
        assertThat(service.duplicateOwned(created.id(), otherUser)).isEmpty();
        assertThat(service.deleteOwned(created.id(), otherUser)).isFalse();
        assertThat(service.deleteOwned(duplicate.id(), userId)).isTrue();
        assertThat(service.deleteOwned(created.id(), userId)).isTrue();
        assertThat(service.findAllForUser(userId)).hasSize(initialCount);
    }
}
