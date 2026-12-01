package com.arinterior.designer.domain;

public record AuthenticatedUser(String id, String fullName, String email) {
    public static AuthenticatedUser from(UserAccount account) {
        return new AuthenticatedUser(account.id(), account.fullName(), account.email());
    }
}
