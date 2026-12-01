package com.arinterior.designer.persistence;

import com.arinterior.designer.domain.RoomDesign;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class DesignRepository {
    private static final String COLUMNS =
            "id, userId, designName, roomType, furnitureItems, thumbnail, createdAt, updatedAt";
    private final JdbcTemplate jdbc;

    public DesignRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<RoomDesign> findAllForUser(String userId) {
        return jdbc.query(
                "SELECT " + COLUMNS + " FROM designs WHERE userId = ? ORDER BY updatedAt DESC",
                this::mapRow,
                userId
        );
    }

    public Optional<RoomDesign> findOwnedById(String id, String userId) {
        return jdbc.query(
                "SELECT " + COLUMNS + " FROM designs WHERE id = ? AND userId = ?",
                this::mapRow,
                id,
                userId
        ).stream().findFirst();
    }

    public void insert(RoomDesign design) {
        jdbc.update(
                """
                INSERT INTO designs
                    (id, userId, designName, roomType, furnitureItems, thumbnail, createdAt, updatedAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                design.id(),
                design.userId(),
                design.designName(),
                design.roomType(),
                design.furnitureItems(),
                design.thumbnail(),
                design.createdAt(),
                design.updatedAt()
        );
    }

    public boolean updateOwned(RoomDesign design) {
        return jdbc.update(
                """
                UPDATE designs
                SET designName = ?, roomType = ?, furnitureItems = ?, thumbnail = ?, updatedAt = ?
                WHERE id = ? AND userId = ?
                """,
                design.designName(),
                design.roomType(),
                design.furnitureItems(),
                design.thumbnail(),
                design.updatedAt(),
                design.id(),
                design.userId()
        ) == 1;
    }

    public boolean deleteOwned(String id, String userId) {
        return jdbc.update("DELETE FROM designs WHERE id = ? AND userId = ?", id, userId) == 1;
    }

    private RoomDesign mapRow(java.sql.ResultSet result, int row) throws java.sql.SQLException {
        return new RoomDesign(
                result.getString("id"),
                result.getString("userId"),
                result.getString("designName"),
                result.getString("roomType"),
                result.getString("furnitureItems"),
                result.getString("thumbnail"),
                result.getString("createdAt"),
                result.getString("updatedAt")
        );
    }
}
