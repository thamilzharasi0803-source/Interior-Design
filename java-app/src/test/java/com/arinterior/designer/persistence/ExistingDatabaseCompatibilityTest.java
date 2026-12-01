package com.arinterior.designer.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.arinterior.designer.domain.FurnitureItem;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.sqlite.SQLiteConfig;

class ExistingDatabaseCompatibilityTest {
    @Test
    void repositoriesReadAllExistingRowsFromTheIsolatedCopyWithoutWriting() throws Exception {
        String databasePath = System.getenv("AR_DESIGNER_DB_PATH");
        Assumptions.assumeTrue(databasePath != null && Files.isRegularFile(Path.of(databasePath)));

        SQLiteConfig config = new SQLiteConfig();
        config.setReadOnly(true);
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + databasePath, config.toProperties());
                var dataSource = new SingleConnectionDataSource(connection, true)) {
            JdbcTemplate jdbc = new JdbcTemplate(dataSource);
            DatabaseSchemaVerifier.verify(connection);

            String existingEmail = jdbc.queryForObject(
                    "SELECT email FROM users ORDER BY id LIMIT 1",
                    String.class
            );
            String designOwner = jdbc.queryForObject(
                    "SELECT userId FROM designs ORDER BY id LIMIT 1",
                    String.class
            );

            assertThat(new UserRepository(jdbc).findByEmail(existingEmail)).isPresent();
            assertThat(new FurnitureRepository(jdbc).findAll(null, null, "featured"))
                    .hasSize(18)
                    .allSatisfy((FurnitureItem item) -> assertThat(item.id()).isNotBlank());
            assertThat(new DesignRepository(jdbc).findAllForUser(designOwner)).isNotEmpty();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class)).isEqualTo(5);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM designs", Integer.class)).isEqualTo(4);
        }
    }
}
