package com.arinterior.designer.ui;

import com.arinterior.designer.service.CurrentUserService;
import com.arinterior.designer.service.DesignService;
import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.combobox.ComboBox;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.H2;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.BeforeEnterEvent;
import com.vaadin.flow.router.BeforeEnterObserver;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;
import java.util.List;

@Route(value = "dashboard", layout = MainLayout.class)
@PageTitle("Dashboard | AR Interior Designer")
public class DashboardView extends VerticalLayout implements BeforeEnterObserver {
    private final CurrentUserService currentUser;
    private final DesignService designs;
    private final TextField designName = new TextField("Design name");
    private final ComboBox<String> roomType = new ComboBox<>("Room type");

    public DashboardView(CurrentUserService currentUser, DesignService designs) {
        this.currentUser = currentUser;
        this.designs = designs;
        setWidthFull();
        setPadding(true);
        addClassName("dashboard-view");

        designName.setValue("New Scandinavian Room");
        roomType.setItems("Living Room", "Bedroom", "Dining Room", "Office", "Bathroom");
        roomType.setValue("Living Room");
        Button create = new Button("Create design", event -> createDesign());
        HorizontalLayout form = new HorizontalLayout(designName, roomType, create);
        form.setAlignItems(Alignment.END);
        form.addClassName("dashboard-create-form");

        add(
                new H1("Welcome to your studio"),
                new Paragraph("Create and manage your saved room designs. The Java room editor is being migrated in a later stage."),
                new H2("Start a design"),
                form,
                new Button("Browse furniture", event -> UI.getCurrent().navigate("catalogue")),
                new Button("View saved designs", event -> UI.getCurrent().navigate("designs"))
        );
    }

    @Override
    public void beforeEnter(BeforeEnterEvent event) {
        if (currentUser.currentUser().isEmpty()) {
            event.rerouteTo(LoginView.class);
        }
    }

    private void createDesign() {
        try {
            String userId = currentUser.currentUser().orElseThrow().id();
            var design = designs.create(userId, designName.getValue(), roomType.getValue());
            UI.getCurrent().navigate("designs/" + design.id());
        } catch (RuntimeException exception) {
            Notification.show("Could not create design: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }
}
