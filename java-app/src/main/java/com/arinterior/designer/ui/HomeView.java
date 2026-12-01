package com.arinterior.designer.ui;

import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;

@Route(value = "", layout = MainLayout.class)
@PageTitle("AR Interior Designer | Java Studio")
public class HomeView extends VerticalLayout {
    public HomeView() {
        setSizeFull();
        setPadding(true);
        setSpacing(true);
        addClassName("studio-home");

        H1 heading = new H1("Thoughtful spaces, designed your way");
        Paragraph description = new Paragraph(
                "The Java studio is being built alongside the existing application. "
                        + "Your existing designs and furniture remain unchanged."
        );
        add(heading, description);
    }
}
