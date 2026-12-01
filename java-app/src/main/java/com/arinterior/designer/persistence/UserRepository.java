package com.arinterior.designer.persistence;

import com.arinterior.designer.domain.UserAccount;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {
    private static final String COLUMNS = "id, fullName, email, passwordHash, createdAt";
    private final JdbcTemplate jdbc;

    public UserRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UserAccount> findByEmail(String email) {
        return jdbc.query(
                "SELECT " + COLUMNS + " FROM users WHERE email = ? LIMIT 1",
                (result, row) -> new UserAccount(
                        result.getString("id"),
                        result.getString("fullName"),
                        result.getString("email"),
                        result.getString("passwordHash"),
                        result.getString("createdAt")
                ),
                email
        ).stream().findFirst();
    }

    public Optional<UserAccount> findById(String id) {
        return jdbc.query(
                "SELECT " + COLUMNS + " FROM users WHERE id = ? LIMIT 1",
                (result, row) -> new UserAccount(
                        result.getString("id"),
                        result.getString("fullName"),
                        result.getString("email"),
                        result.getString("passwordHash"),
                        result.getString("createdAt")
                ),
                id
        ).stream().findFirst();
    }

    public boolean existsByEmail(String email) {
        Integer exists = jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM users WHERE email = ?)",
                Integer.class,
                email
        );
        return exists != null && exists > 0;
    }

    public void insert(UserAccount user) {
        jdbc.update(
                "INSERT INTO users (id, fullName, email, passwordHash, createdAt) VALUES (?, ?, ?, ?, ?)",
                user.id(),
                user.fullName(),
                user.email(),
                user.passwordHash(),
                user.createdAt()
        );
    }
}
