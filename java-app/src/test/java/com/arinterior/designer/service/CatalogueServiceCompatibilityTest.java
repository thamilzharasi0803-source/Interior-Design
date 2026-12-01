package com.arinterior.designer.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.arinterior.designer.persistence.FurnitureRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.sqlite.SQLiteConfig;

class CatalogueServiceCompatibilityTest {
    @Test
    void filtersExistingFurnitureAndDisclosesReferenceAssetsFromReadOnlyCopy() throws Exception {
        String databasePath = System.getenv("AR_DESIGNER_DB_PATH");
        Assumptions.assumeTrue(databasePath != null && Files.isRegularFile(Path.of(databasePath)));

        SQLiteConfig config = new SQLiteConfig();
        config.setReadOnly(true);
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + databasePath, config.toProperties());
                var dataSource = new SingleConnectionDataSource(connection, true)) {
            CatalogueService catalogue = new CatalogueService(
                    new FurnitureRepository(new JdbcTemplate(dataSource)),
                    new FurnitureTaxonomy(),
                    new ObjectMapper()
            );

            var all = catalogue.browse("all", "", 2500.0, "featured");
            var sofas = catalogue.browse("living-sofas", "", 2500.0, "name");
            var emptyCategory = catalogue.browse("office-desks", "", 2500.0, "featured");
            var search = catalogue.browse("all", "mikael", null, "featured");
            var budget = catalogue.browse("all", "", 500.0, "price-low");
            var inexpensiveFirst = catalogue.browse("all", "", null, "price-low");
            var expensiveFirst = catalogue.browse("all", "", null, "price-high");
            var alphabetical = catalogue.browse("all", "", null, "name");
            int categorizedCount = 0;
            for (var furnitureCategory : new FurnitureTaxonomy().categories()) {
                var matchingCategory = catalogue.browse(furnitureCategory.id(), "", null, "featured");
                assertThat(matchingCategory).allSatisfy(item ->
                        assertThat(item.metadata().category().id()).isEqualTo(furnitureCategory.id()));
                categorizedCount += matchingCategory.size();
            }

            assertThat(all).hasSize(18);
            assertThat(all.stream().filter(item -> item.modelUrl() != null)).hasSize(16);
            assertThat(all.stream().filter(item -> item.modelUrl() == null)).hasSize(2);
            assertThat(sofas).hasSize(4);
            assertThat(sofas).allSatisfy(item ->
                    assertThat(item.metadata().category().id()).isEqualTo("living-sofas"));
            assertThat(emptyCategory).isEmpty();
            assertThat(all).allSatisfy(item ->
                    assertThat(item.colors()).isNotEmpty());
            assertThat(search).isNotEmpty();
            assertThat(search).allSatisfy(item ->
                    assertThat(item.furniture().designer().toLowerCase()).contains("mikael"));
            assertThat(budget).isNotEmpty();
            assertThat(budget).allSatisfy(item ->
                    assertThat(item.furniture().price()).isLessThanOrEqualTo(500.0));
            assertThat(expensiveFirst.get(0).furniture().price())
                    .isGreaterThanOrEqualTo(expensiveFirst.get(expensiveFirst.size() - 1).furniture().price());
            assertThat(inexpensiveFirst.get(0).furniture().price())
                    .isLessThanOrEqualTo(inexpensiveFirst.get(inexpensiveFirst.size() - 1).furniture().price());
            assertThat(alphabetical.stream().map(item -> item.furniture().name().toLowerCase()).toList())
                    .isSorted();
            assertThat(categorizedCount).isEqualTo(18);
        }
    }
}
