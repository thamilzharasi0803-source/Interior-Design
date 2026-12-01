package com.arinterior.designer.ui;

import com.arinterior.designer.domain.RoomDesign;
import com.arinterior.designer.service.CurrentUserService;
import com.arinterior.designer.service.DesignService;
import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.confirmdialog.ConfirmDialog;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.router.BeforeEnterEvent;
import com.vaadin.flow.router.BeforeEnterObserver;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;
import java.util.List;

@Route(value = "designs", layout = MainLayout.class)
@PageTitle("My Designs | AR Interior Designer")
public class DesignsView extends VerticalLayout implements BeforeEnterObserver {
    private final CurrentUserService currentUser;
    private final DesignService designService;
    private final Grid<RoomDesign> grid = new Grid<>(RoomDesign.class, false);

    public DesignsView(CurrentUserService currentUser, DesignService designService) {
        this.currentUser = currentUser;
        this.designService = designService;
        setWidthFull();
        setPadding(true);
        addClassName("saved-designs-view");

        grid.addColumn(RoomDesign::designName).setHeader("Design").setFlexGrow(1);
        grid.addColumn(RoomDesign::roomType).setHeader("Room type");
        grid.addColumn(RoomDesign::updatedAt).setHeader("Last updated");
        grid.addComponentColumn(this::actions).setHeader("Actions").setFlexGrow(0);
        grid.setWidthFull();
        add(
                new H1("My Saved Designs"),
                new Paragraph("Your saved layouts are stored in the existing design table; legacy layout data is preserved."),
                grid
        );
        refresh();
    }

    @Override
    public void beforeEnter(BeforeEnterEvent event) {
        if (currentUser.currentUser().isEmpty()) {
            event.rerouteTo(LoginView.class);
        }
    }

    private HorizontalLayout actions(RoomDesign design) {
        Button open = new Button("Open", event ->
                UI.getCurrent().navigate("designs/" + design.id())
        );
        Button duplicate = new Button("Duplicate", event -> duplicate(design));
        Button delete = new Button("Delete", event -> confirmDelete(design));
        return new HorizontalLayout(open, duplicate, delete);
    }

    private void refresh() {
        try {
            String userId = currentUser.currentUser().map(user -> user.id()).orElse(null);
            if (userId == null) {
                grid.setItems(List.of());
                return;
            }
            grid.setItems(designService.findAllForUser(userId));
        } catch (RuntimeException exception) {
            grid.setItems(List.of());
            Notification.show("Could not load saved designs: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }

    private void duplicate(RoomDesign design) {
        try {
            String userId = currentUser.currentUser().orElseThrow().id();
            designService.duplicateOwned(design.id(), userId)
                    .orElseThrow(() -> new IllegalStateException("Design is unavailable or not owned by this account."));
            refresh();
        } catch (RuntimeException exception) {
            Notification.show("Could not duplicate design: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }

    private void confirmDelete(RoomDesign design) {
        ConfirmDialog dialog = new ConfirmDialog();
        dialog.setHeader("Delete saved design?");
        dialog.setText("“" + design.designName() + "” will be permanently removed from your saved designs.");
        dialog.setCancelable(true);
        dialog.setCancelText("Cancel");
        dialog.setConfirmText("Delete");
        dialog.setConfirmButtonTheme("error primary");
        dialog.addConfirmListener(event -> {
            try {
                String userId = currentUser.currentUser().orElseThrow().id();
                if (!designService.deleteOwned(design.id(), userId)) {
                    throw new IllegalStateException("Design is unavailable or not owned by this account.");
                }
                refresh();
            } catch (RuntimeException exception) {
                Notification.show("Could not delete design: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
            }
        });
        dialog.open();
    }
}
