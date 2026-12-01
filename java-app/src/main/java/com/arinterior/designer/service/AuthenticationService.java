package com.arinterior.designer.service;

import com.arinterior.designer.domain.AuthenticatedUser;
import com.arinterior.designer.domain.UserAccount;
import com.arinterior.designer.persistence.UserRepository;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthenticationService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private final UserRepository users;
    private final BCryptPasswordEncoder passwordEncoder;

    public AuthenticationService(UserRepository users, BCryptPasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public AuthenticatedUser register(String fullName, String email, String password) {
        String normalizedName = fullName == null ? "" : fullName.trim();
        String normalizedEmail = normalizeEmail(email);
        validateRegistration(normalizedName, normalizedEmail, password);
        if (users.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("An account with this email address already exists.");
        }

        UserAccount account = new UserAccount(
                UUID.randomUUID().toString(),
                normalizedName,
                normalizedEmail,
                passwordEncoder.encode(password),
                Instant.now().toString()
        );
        try {
            users.insert(account);
        } catch (DataIntegrityViolationException exception) {
            throw new IllegalArgumentException(
                    "An account with this email address already exists.",
                    exception
            );
        }
        return AuthenticatedUser.from(account);
    }

    public AuthenticatedUser authenticate(String email, String password) {
        if (email == null || email.isBlank() || password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Email and password are required.");
        }

        UserAccount account = users.findByEmail(normalizeEmail(email))
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
        if (!passwordEncoder.matches(password, account.passwordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        return AuthenticatedUser.from(account);
    }

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private void validateRegistration(String fullName, String email, String password) {
        if (fullName.isBlank() || email.isBlank() || password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Full name, email, and password are required.");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException("Please provide a valid email address.");
        }
        if (password.length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters long.");
        }
    }
}
