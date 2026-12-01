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
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;

@Route(value = "register", layout = MainLayout.class)
@PageTitle("Create Account | AR Interior Designer")
public class RegisterView extends VerticalLayout {
    public RegisterView(AuthenticationService authentication, CurrentUserService currentUser) {
        setWidthFull();
        setAlignItems(Alignment.CENTER);
        setPadding(true);

        H1 title = new H1("Create your account");
        Paragraph intro = new Paragraph("Save room concepts and return to them any time.");
        TextField fullName = new TextField("Full name");
        fullName.setRequiredIndicatorVisible(true);
        fullName.setAutocomplete(Autocomplete.NAME);
        fullName.setWidthFull();

        EmailField email = new EmailField("Email address");
        email.setRequiredIndicatorVisible(true);
        email.setAutocomplete(Autocomplete.EMAIL);
        email.setWidthFull();

        PasswordField password = new PasswordField("Password");
        password.setHelperText("Use at least 6 characters.");
        password.setRequiredIndicatorVisible(true);
        password.setAutocomplete(Autocomplete.NEW_PASSWORD);
        password.setWidthFull();

        Button submit = new Button("Create account", event -> {
            try {
                var user = authentication.register(fullName.getValue(), email.getValue(), password.getValue());
                currentUser.signIn(user);
                MainLayout.refreshCurrentNavigation();
                UI.getCurrent().navigate("dashboard");
            } catch (IllegalArgumentException exception) {
                Notification.show(exception.getMessage(), 4000, Notification.Position.MIDDLE);
            }
        });
        submit.setWidthFull();

        addClassName("auth-card");
        add(title, intro, fullName, email, password, submit, new Anchor("/login", "Already have an account? Sign in"));
    }
}
