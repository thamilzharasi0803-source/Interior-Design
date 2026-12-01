package com.arinterior.designer.ui;

import com.vaadin.flow.component.applayout.AppLayout;
import com.vaadin.flow.component.applayout.DrawerToggle;
import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.orderedlayout.FlexComponent;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.sidenav.SideNav;
import com.vaadin.flow.component.sidenav.SideNavItem;
import com.vaadin.flow.component.Component;
import com.vaadin.flow.router.AfterNavigationEvent;
import com.vaadin.flow.router.AfterNavigationObserver;
import com.vaadin.flow.theme.lumo.LumoUtility;
import com.arinterior.designer.service.CurrentUserService;
import java.util.Optional;

public class MainLayout extends AppLayout implements AfterNavigationObserver {
    private final CurrentUserService currentUser;
    private final SideNav navigation = new SideNav();
    private final HorizontalLayout accountActions = new HorizontalLayout();

    public MainLayout(CurrentUserService currentUser) {
        this.currentUser = currentUser;
        DrawerToggle toggle = new DrawerToggle();
        H1 title = new H1("AR Interior Designer");
        title.addClassNames(LumoUtility.FontSize.LARGE, LumoUtility.Margin.NONE);
        accountActions.setAlignItems(FlexComponent.Alignment.CENTER);
        addToNavbar(toggle, title, accountActions);
        addToDrawer(navigation);
        addClassName("studio-shell");
    }

    @Override
    public void afterNavigation(AfterNavigationEvent event) {
        refreshNavigation();
    }

    public static void refreshCurrentNavigation() {
        UI ui = UI.getCurrent();
        if (ui == null) {
            return;
        }
        ui.getChildren()
                .map(MainLayout::findLayout)
                .flatMap(Optional::stream)
                .findFirst()
                .ifPresent(MainLayout::refreshNavigation);
    }

    private static Optional<MainLayout> findLayout(Component component) {
        if (component instanceof MainLayout layout) {
            return Optional.of(layout);
        }
        return component.getChildren()
                .map(MainLayout::findLayout)
                .flatMap(Optional::stream)
                .findFirst();
    }

    private void refreshNavigation() {
        navigation.removeAll();
        navigation.addItem(new SideNavItem("Studio", "/"));
        navigation.addItem(new SideNavItem("Catalogue", "/catalogue"));
        if (currentUser.currentUser().isPresent()) {
            navigation.addItem(new SideNavItem("Dashboard", "/dashboard"));
            navigation.addItem(new SideNavItem("My Designs", "/designs"));
            Button signOut = new Button("Sign out", clickEvent -> {
                currentUser.signOut();
                refreshNavigation();
                UI.getCurrent().navigate("login");
            });
            accountActions.removeAll();
            accountActions.add(signOut);
        } else {
            navigation.addItem(new SideNavItem("Sign in", "/login"));
            navigation.addItem(new SideNavItem("Create account", "/register"));
            accountActions.removeAll();
        }
    }
}
