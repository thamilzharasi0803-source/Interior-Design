package com.arinterior.designer.ui;

import com.arinterior.designer.service.AuthenticationService;
import com.arinterior.designer.service.CurrentUserService;
import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.html.Anchor;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.Autocomplete;
import com.vaadin.flow.component.textfield.EmailField;
import com.vaadin.flow.component.textfield.PasswordField;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;

@Route(value = "login", layout = MainLayout.class)
@PageTitle("Sign In | AR Interior Designer")
public class LoginView extends VerticalLayout {
    public LoginView(AuthenticationService authentication, CurrentUserService currentUser) {
        setWidthFull();
        setAlignItems(Alignment.CENTER);
        setPadding(true);

        H1 title = new H1("Welcome back");
        Paragraph intro = new Paragraph("Sign in to continue to your saved room designs.");
        EmailField email = new EmailField("Email address");
        email.setRequiredIndicatorVisible(true);
        email.setAutocomplete(Autocomplete.EMAIL);
        email.setWidthFull();

        PasswordField password = new PasswordField("Password");
        password.setRequiredIndicatorVisible(true);
        password.setAutocomplete(Autocomplete.CURRENT_PASSWORD);
        password.setWidthFull();

        Button submit = new Button("Sign in", event -> {
            try {
                var user = authentication.authenticate(email.getValue(), password.getValue());
                currentUser.signIn(user);
                MainLayout.refreshCurrentNavigation();
                UI.getCurrent().navigate("dashboard");
            } catch (IllegalArgumentException exception) {
                Notification.show(exception.getMessage(), 4000, Notification.Position.MIDDLE);
            }
        });
        submit.setWidthFull();

        addClassName("auth-card");
        add(title, intro, email, password, submit, new Anchor("/register", "Create an account"));
    }
}
