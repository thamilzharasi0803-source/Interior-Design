package com.arinterior.designer.service;

import com.arinterior.designer.domain.AuthenticatedUser;
import com.vaadin.flow.server.VaadinSession;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class CurrentUserService {
    public Optional<AuthenticatedUser> currentUser() {
        VaadinSession session = VaadinSession.getCurrent();
        if (session == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(session.getAttribute(AuthenticatedUser.class));
    }

    public void signIn(AuthenticatedUser user) {
        VaadinSession session = VaadinSession.getCurrent();
        if (session == null) {
            throw new IllegalStateException("A Vaadin session is required to sign in.");
        }
        session.setAttribute(AuthenticatedUser.class, user);
    }

    public void signOut() {
        VaadinSession session = VaadinSession.getCurrent();
        if (session != null) {
            session.setAttribute(AuthenticatedUser.class, null);
        }
    }
}
