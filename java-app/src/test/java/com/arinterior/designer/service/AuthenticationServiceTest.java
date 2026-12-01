package com.arinterior.designer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.arinterior.designer.persistence.UserRepository;
import java.sql.DriverManager;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.sqlite.SQLiteConfig;

class AuthenticationServiceTest {
    @TempDir
    java.nio.file.Path tempDir;

    private AuthenticationService authentication;
    private JdbcTemplate jdbc;
    private SingleConnectionDataSource dataSource;

    @BeforeEach
    void setUp() throws Exception {
        var connection = DriverManager.getConnection("jdbc:sqlite:" + tempDir.resolve("auth-test.db"));
        dataSource = new SingleConnectionDataSource(connection, true);
        jdbc = new JdbcTemplate(dataSource);
        jdbc.execute("""
                CREATE TABLE users (
                    id TEXT PRIMARY KEY,
                    fullName TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    passwordHash TEXT NOT NULL,
                    createdAt DATETIME NOT NULL
                )
                """);
        authentication = new AuthenticationService(new UserRepository(jdbc), new BCryptPasswordEncoder(10));
    }

    @AfterEach
    void closeConnection() {
        dataSource.destroy();
    }

    @Test
    void registersNormalizedUserAndAuthenticatesBcryptPassword() {
        var registered = authentication.register("  Ada Lovelace  ", " ADA@EXAMPLE.COM ", "designpass");
        var authenticated = authentication.authenticate("ada@example.com", "designpass");

        assertThat(registered).isEqualTo(authenticated);
        assertThat(registered.fullName()).isEqualTo("Ada Lovelace");
        assertThat(registered.email()).isEqualTo("ada@example.com");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT passwordHash FROM users", String.class))
                .startsWith("$2");
    }

    @Test
    void rejectsMalformedRegistrationAndDuplicateAccounts() {
        assertThatThrownBy(() -> authentication.register("Test", "not-an-email", "designpass"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("valid email");
        assertThatThrownBy(() -> authentication.register("Test", "test@example.com", "short"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("6 characters");

        authentication.register("Test", "test@example.com", "designpass");
        assertThatThrownBy(() -> authentication.register("Other", "TEST@example.com", "designpass"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("already exists");
    }

    @Test
    void rejectsIncorrectCredentialsWithGenericMessage() {
        authentication.register("Test", "test@example.com", "designpass");

        assertThatThrownBy(() -> authentication.authenticate("test@example.com", "wrong-pass"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid email or password.");
        assertThatThrownBy(() -> authentication.authenticate("missing@example.com", "designpass"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid email or password.");
    }

    @Test
    void authenticatesExistingSeededBcryptHashInTheIsolatedDatabaseCopy() throws Exception {
        String databasePath = System.getenv("AR_DESIGNER_DB_PATH");
        Assumptions.assumeTrue(databasePath != null && Files.isRegularFile(Path.of(databasePath)));

        SQLiteConfig config = new SQLiteConfig();
        config.setReadOnly(true);
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + databasePath, config.toProperties());
                var existingDataSource = new SingleConnectionDataSource(connection, true)) {
            var repository = new UserRepository(new JdbcTemplate(existingDataSource));
            String email = "astrid.dahl@scandinaviandesign.com";
            Assumptions.assumeTrue(repository.findByEmail(email).isPresent());

            var service = new AuthenticationService(repository, new BCryptPasswordEncoder(10));
            var user = service.authenticate(email, "scandipassword123");

            assertThat(user.email()).isEqualTo(email);
        }
    }
}
