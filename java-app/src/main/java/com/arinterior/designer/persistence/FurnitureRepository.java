package com.arinterior.designer.persistence;

import com.arinterior.designer.domain.FurnitureItem;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FurnitureRepository {
    private static final String COLUMNS = """
            id, name, description, category, price, imageUrl, modelUrl, width, height, depth,
            availableColors, designer, material, shape, featured, isNew, rating, reviewsCount, createdAt
            """;
    private final JdbcTemplate jdbc;

    public FurnitureRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<FurnitureItem> findAll(String search, Double maxPrice, String sortBy) {
        StringBuilder sql = new StringBuilder("SELECT ").append(COLUMNS).append(" FROM furniture WHERE 1 = 1");
        java.util.ArrayList<Object> parameters = new java.util.ArrayList<>();

        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.trim() + "%";
            sql.append(" AND (name LIKE ? COLLATE NOCASE OR description LIKE ? COLLATE NOCASE")
                    .append(" OR designer LIKE ? COLLATE NOCASE OR material LIKE ? COLLATE NOCASE)");
            parameters.add(pattern);
            parameters.add(pattern);
            parameters.add(pattern);
            parameters.add(pattern);
        }
        if (maxPrice != null) {
            sql.append(" AND price <= ?");
            parameters.add(maxPrice);
        }

        sql.append(" ORDER BY ").append(orderBy(sortBy));
        return jdbc.query(sql.toString(), this::mapRow, parameters.toArray());
    }

    public Optional<FurnitureItem> findById(String id) {
        return jdbc.query(
                "SELECT " + COLUMNS + " FROM furniture WHERE id = ?",
                this::mapRow,
                id
        ).stream().findFirst();
    }

    private String orderBy(String sortBy) {
        return switch (sortBy == null ? "featured" : sortBy) {
            case "price-low" -> "price ASC";
            case "price-high" -> "price DESC";
            case "name" -> "name COLLATE NOCASE ASC";
            default -> "featured DESC, name COLLATE NOCASE ASC";
        };
    }

    private FurnitureItem mapRow(java.sql.ResultSet result, int row) throws java.sql.SQLException {
        return new FurnitureItem(
                result.getString("id"),
                result.getString("name"),
                result.getString("description"),
                result.getString("category"),
                result.getDouble("price"),
                result.getString("imageUrl"),
                result.getString("modelUrl"),
                result.getDouble("width"),
                result.getDouble("height"),
                result.getDouble("depth"),
                result.getString("availableColors"),
                result.getString("designer"),
                result.getString("material"),
                result.getString("shape"),
                result.getBoolean("featured"),
                result.getBoolean("isNew"),
                result.getDouble("rating"),
                result.getInt("reviewsCount"),
                result.getString("createdAt")
        );
    }
}
