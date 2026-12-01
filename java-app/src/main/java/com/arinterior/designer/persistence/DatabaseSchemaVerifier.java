package com.arinterior.designer.persistence;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import javax.sql.DataSource;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class DatabaseSchemaVerifier implements ApplicationRunner {
    private static final Map<String, Set<String>> REQUIRED_COLUMNS = requiredColumns();
    private final DataSource dataSource;

    public DatabaseSchemaVerifier(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            verify(connection);
        }
    }

    public static void verify(Connection connection) throws SQLException {
        for (var entry : REQUIRED_COLUMNS.entrySet()) {
            Set<String> actual = new LinkedHashSet<>();
            try (var statement = connection.createStatement();
                    var result = statement.executeQuery("PRAGMA table_info(\"" + entry.getKey() + "\")")) {
                while (result.next()) {
                    actual.add(result.getString("name"));
                }
            }

            if (!actual.containsAll(entry.getValue())) {
                Set<String> missing = new LinkedHashSet<>(entry.getValue());
                missing.removeAll(actual);
                throw new IllegalStateException(
                        "SQLite table '" + entry.getKey() + "' is missing expected columns: " + missing
                );
            }
        }
    }

    private static Map<String, Set<String>> requiredColumns() {
        Map<String, Set<String>> columns = new LinkedHashMap<>();
        columns.put("users", Set.of("id", "fullName", "email", "passwordHash", "createdAt"));
        columns.put("furniture", Set.of(
                "id", "name", "description", "category", "price", "imageUrl", "modelUrl",
                "width", "height", "depth", "availableColors", "designer", "material",
                "shape", "featured", "isNew", "rating", "reviewsCount", "createdAt"
        ));
        columns.put("designs", Set.of(
                "id", "userId", "designName", "roomType", "furnitureItems",
                "thumbnail", "createdAt", "updatedAt"
        ));
        return Collections.unmodifiableMap(columns);
    }
}
