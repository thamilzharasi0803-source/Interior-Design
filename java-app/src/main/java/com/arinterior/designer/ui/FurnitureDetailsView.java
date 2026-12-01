package com.arinterior.designer.ui;

import com.arinterior.designer.domain.CatalogueItem;
import com.arinterior.designer.service.CatalogueService;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.Image;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.html.Span;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.router.BeforeEvent;
import com.vaadin.flow.router.HasUrlParameter;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;

@Route(value = "furniture", layout = MainLayout.class)
@PageTitle("Furniture Details | AR Interior Designer")
public class FurnitureDetailsView extends VerticalLayout implements HasUrlParameter<String> {
    private final CatalogueService catalogue;

    public FurnitureDetailsView(CatalogueService catalogue) {
        this.catalogue = catalogue;
        setWidthFull();
        setPadding(true);
        addClassName("furniture-detail");
    }

    @Override
    public void setParameter(BeforeEvent event, String id) {
        removeAll();
        CatalogueItem item = catalogue.findById(id).orElse(null);
        if (item == null) {
            add(new H1("Furniture not found"), new Paragraph("This item is not in the existing catalogue."));
            return;
        }

        Image image = new Image(item.furniture().imageUrl(), item.furniture().name());
        image.addClassName("furniture-detail-image");

        VerticalLayout details = new VerticalLayout();
        details.setPadding(false);
        details.add(
                new Span(item.metadata().category().name()),
                new H1(item.furniture().name()),
                new Paragraph(item.furniture().description()),
                new Paragraph(item.furniture().designer() == null ? "" : item.furniture().designer()),
                new Paragraph(item.furniture().material() == null ? "" : item.furniture().material()),
                new Paragraph(String.format(
                        "%.0f W × %.0f D × %.0f H cm",
                        item.furniture().width(),
                        item.furniture().depth(),
                        item.furniture().height()
                )),
                new Paragraph(String.format("$%,.0f", item.furniture().price())),
                new Paragraph(item.modelDisclosure())
        );

        HorizontalLayout colors = new HorizontalLayout();
        colors.setAlignItems(Alignment.CENTER);
        colors.add(new Span("Available colours:"));
        item.colors().forEach(color -> {
            Span swatch = new Span(color.name());
            swatch.addClassName("colour-chip");
            swatch.getStyle().set("background-color", color.hex());
            swatch.getElement().setAttribute("title", color.name());
            swatch.getElement().setAttribute("aria-label", color.name());
            colors.add(swatch);
        });
        details.add(colors);

        Button place = new Button("Room designer in progress");
        place.setEnabled(false);
        place.getElement().setAttribute("title", "Room designer migration is not yet implemented.");
        details.add(place);

        HorizontalLayout layout = new HorizontalLayout(image, details);
        layout.setWidthFull();
        layout.setAlignItems(Alignment.START);
        layout.addClassName("furniture-detail-layout");
        add(layout);
    }
}
