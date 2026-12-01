package com.arinterior.designer.ui;

import com.arinterior.designer.domain.RoomDesign;
import com.arinterior.designer.service.CurrentUserService;
import com.arinterior.designer.service.DesignService;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.H2;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.router.BeforeEvent;
import com.vaadin.flow.router.BeforeEnterEvent;
import com.vaadin.flow.router.BeforeEnterObserver;
import com.vaadin.flow.router.HasUrlParameter;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;

@Route(value = "designs", layout = MainLayout.class)
@PageTitle("Saved Design | AR Interior Designer")
public class DesignDetailsView extends VerticalLayout implements HasUrlParameter<String>, BeforeEnterObserver {
    private final CurrentUserService currentUser;
    private final DesignService designService;
    private final TextField name = new TextField("Design name");
    private String designId;
    private RoomDesign design;

    public DesignDetailsView(CurrentUserService currentUser, DesignService designService) {
        this.currentUser = currentUser;
        this.designService = designService;
        setWidthFull();
        setPadding(true);
        addClassName("design-details-view");
    }

    @Override
    public void beforeEnter(BeforeEnterEvent event) {
        if (currentUser.currentUser().isEmpty()) {
            event.rerouteTo(LoginView.class);
        }
    }

    @Override
    public void setParameter(BeforeEvent event, String id) {
        designId = id;
        loadDesign();
    }

    private void loadDesign() {
        removeAll();
        try {
            String userId = currentUser.currentUser().orElseThrow().id();
            design = designService.findOwnedById(designId, userId).orElse(null);
            if (design == null) {
                add(new H1("Design not found"), new Paragraph("This saved design is unavailable to the current account."));
                return;
            }
            var layout = designService.decodeLayout(design);
            name.setValue(design.designName());
            add(
                    new Button("Back to saved designs", event -> getUI().ifPresent(ui -> ui.navigate("designs"))),
                    new H1(design.designName()),
                    new Paragraph(design.roomType() + " · Updated " + design.updatedAt()),
                    name,
                    new Button("Save name", event -> rename()),
                    new H2("Saved layout"),
                    new Paragraph(layout.placedItems().size() + " placed furniture items"),
                    new Paragraph(layout.roomDimensions() == null
                            ? "Room dimensions are not included in this saved layout."
                            : "Room dimensions are preserved in this layout."),
                    new Paragraph(layout.roomSettings() == null
                            ? "Room appearance settings are not included in this saved layout."
                            : "Room appearance settings are preserved in this layout."),
                    new Paragraph("The interactive 2D/3D room editor is still in migration and is not available on this page.")
            );
        } catch (RuntimeException exception) {
            add(new H1("Could not open design"), new Paragraph(exception.getMessage()));
            Notification.show("Design error: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }

    private void rename() {
        try {
            String userId = currentUser.currentUser().orElseThrow().id();
            design = designService.renameOwned(designId, userId, name.getValue())
                    .orElseThrow(() -> new IllegalStateException("Design is unavailable or not owned by this account."));
            Notification.show("Design name saved.", 3000, Notification.Position.BOTTOM_START);
            loadDesign();
        } catch (RuntimeException exception) {
            Notification.show("Could not save design name: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }
}
