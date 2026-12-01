package com.arinterior.designer.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Assumptions;
import org.sqlite.SQLiteConfig;

class DatabaseSchemaVerifierTest {
    @Test
    void verifiesTheIsolatedCopyOfTheExistingDatabaseReadOnly() throws Exception {
        String databasePath = System.getenv("AR_DESIGNER_DB_PATH");
        Assumptions.assumeTrue(databasePath != null && Files.isRegularFile(Path.of(databasePath)));

        SQLiteConfig config = new SQLiteConfig();
        config.setReadOnly(true);
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + databasePath, config.toProperties())) {
            DatabaseSchemaVerifier.verify(connection);
        }
    }

    @Test
    void acceptsTheExistingPrismaTableShapeWithoutCreatingTables() throws Exception {
        try (var connection = DriverManager.getConnection("jdbc:sqlite::memory:");
                var statement = connection.createStatement()) {
            statement.execute("CREATE TABLE users (id TEXT, fullName TEXT, email TEXT, passwordHash TEXT, createdAt DATETIME)");
            statement.execute("""
                    CREATE TABLE furniture (
                        id TEXT, name TEXT, description TEXT, category TEXT, price REAL, imageUrl TEXT, modelUrl TEXT,
                        width REAL, height REAL, depth REAL, availableColors TEXT, designer TEXT, material TEXT,
                        shape TEXT, featured BOOLEAN, isNew BOOLEAN, rating REAL, reviewsCount INTEGER, createdAt DATETIME
                    )
                    """);
            statement.execute("""
                    CREATE TABLE designs (
                        id TEXT, userId TEXT, designName TEXT, roomType TEXT, furnitureItems TEXT,
                        thumbnail TEXT, createdAt DATETIME, updatedAt DATETIME
                    )
                    """);

            DatabaseSchemaVerifier.verify(connection);

            assertThat(connection.getMetaData().getTables(null, null, "users", null).next()).isTrue();
        }
    }

    @Test
    void failsClearlyWhenAnExistingTableIsMissing() throws Exception {
        try (var connection = DriverManager.getConnection("jdbc:sqlite::memory:");
                var statement = connection.createStatement()) {
            statement.execute("CREATE TABLE users (id TEXT, fullName TEXT, email TEXT, createdAt DATETIME)");
            statement.execute("""
                    CREATE TABLE furniture (
                        id TEXT, name TEXT, description TEXT, category TEXT, price REAL, imageUrl TEXT, modelUrl TEXT,
                        width REAL, height REAL, depth REAL, availableColors TEXT, designer TEXT, material TEXT,
                        shape TEXT, featured BOOLEAN, isNew BOOLEAN, rating REAL, reviewsCount INTEGER, createdAt DATETIME
                    )
                    """);
            statement.execute("""
                    CREATE TABLE designs (
                        id TEXT, userId TEXT, designName TEXT, roomType TEXT, furnitureItems TEXT,
                        thumbnail TEXT, createdAt DATETIME, updatedAt DATETIME
                    )
                    """);

            assertThatThrownBy(() -> DatabaseSchemaVerifier.verify(connection))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("users")
                    .hasMessageContaining("passwordHash");
        }
    }
}
