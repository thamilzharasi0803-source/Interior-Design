package com.arinterior.designer.domain;

public record UserAccount(
        String id,
        String fullName,
        String email,
        String passwordHash,
        String createdAt
) {
}
