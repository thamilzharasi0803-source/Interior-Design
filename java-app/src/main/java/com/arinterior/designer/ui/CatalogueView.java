package com.arinterior.designer.ui;

import com.arinterior.designer.domain.CatalogueItem;
import com.arinterior.designer.domain.FurnitureCategory;
import com.arinterior.designer.service.CatalogueService;
import com.arinterior.designer.service.FurnitureTaxonomy;
import com.vaadin.flow.component.UI;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.combobox.ComboBox;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.html.H1;
import com.vaadin.flow.component.html.Image;
import com.vaadin.flow.component.html.Paragraph;
import com.vaadin.flow.component.notification.Notification;
import com.vaadin.flow.component.orderedlayout.HorizontalLayout;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.textfield.NumberField;
import com.vaadin.flow.component.textfield.TextField;
import com.vaadin.flow.data.value.ValueChangeMode;
import com.vaadin.flow.router.PageTitle;
import com.vaadin.flow.router.Route;
import java.util.List;

@Route(value = "catalogue", layout = MainLayout.class)
@PageTitle("Furniture Catalogue | AR Interior Designer")
public class CatalogueView extends VerticalLayout {
    private final CatalogueService catalogue;
    private final ComboBox<FurnitureCategory> category = new ComboBox<>("Furniture category");
    private final TextField search = new TextField("Search");
    private final NumberField maxPrice = new NumberField("Maximum price");
    private final ComboBox<String> sort = new ComboBox<>("Sort");
    private final Grid<CatalogueItem> products = new Grid<>(CatalogueItem.class, false);
    private final Paragraph count = new Paragraph();

    public CatalogueView(CatalogueService catalogue, FurnitureTaxonomy taxonomy) {
        this.catalogue = catalogue;
        setSizeFull();
        setPadding(true);
        addClassName("catalogue-view");

        H1 title = new H1("Furniture Catalogue");
        Paragraph intro = new Paragraph(
                "Explore the existing collection. Reference models are clearly distinguished from exact product assets."
        );

        List<CatalogueItem> inventory = catalogue.browse("all", "", null, "featured");
        category.setItems(taxonomy.categories());
        category.setItemLabelGenerator(item -> item.name() + " (" + categoryCount(inventory, item.id()) + ")");
        category.setClearButtonVisible(true);
        category.setWidth("min(100%, 22rem)");

        search.setPlaceholder("Search name, designer, or material");
        search.setClearButtonVisible(true);
        search.setValueChangeMode(ValueChangeMode.LAZY);
        search.setWidth("min(100%, 22rem)");

        maxPrice.setMin(0);
        maxPrice.setValue(2500.0);
        maxPrice.setStep(100);
        maxPrice.setWidth("12rem");

        sort.setItems("featured", "price-low", "price-high", "name");
        sort.setItemLabelGenerator(this::sortLabel);
        sort.setValue("featured");
        sort.setWidth("14rem");

        Button reset = new Button("Reset filters", event -> {
            category.clear();
            search.clear();
            maxPrice.setValue(2500.0);
            sort.setValue("featured");
            refresh();
        });

        HorizontalLayout filters = new HorizontalLayout(category, search, maxPrice, sort, reset);
        filters.setWidthFull();
        filters.setAlignItems(Alignment.END);
        filters.addClassName("catalogue-filters");

        products.addComponentColumn(item -> {
            Image image = new Image(item.furniture().imageUrl(), item.furniture().name());
            image.addClassName("catalogue-thumb");
            return image;
        }).setHeader("Preview").setFlexGrow(0).setWidth("7rem");
        products.addColumn(item -> item.furniture().name()).setHeader("Furniture").setFlexGrow(1);
        products.addColumn(item -> item.metadata().category().name()).setHeader("Category");
        products.addColumn(item -> dimensions(item)).setHeader("Dimensions");
        products.addColumn(CatalogueItem::modelDisclosure).setHeader("3D asset");
        products.addColumn(item -> String.format("$%,.0f", item.furniture().price())).setHeader("Price");
        products.addComponentColumn(item -> new Button("Details", event ->
                UI.getCurrent().navigate("furniture/" + item.furniture().id())
        )).setHeader("Product").setFlexGrow(0);
        products.setAllRowsVisible(true);
        products.setWidthFull();
        products.addClassName("catalogue-grid");

        category.addValueChangeListener(event -> refresh());
        search.addValueChangeListener(event -> refresh());
        maxPrice.addValueChangeListener(event -> refresh());
        sort.addValueChangeListener(event -> refresh());

        add(title, intro, filters, count, products);
        refresh();
    }

    private long categoryCount(List<CatalogueItem> items, String categoryId) {
        return items.stream()
                .filter(item -> item.metadata().category().id().equals(categoryId))
                .count();
    }

    private String dimensions(CatalogueItem item) {
        var product = item.furniture();
        return String.format("%.0f × %.0f × %.0f cm", product.width(), product.depth(), product.height());
    }

    private String sortLabel(String value) {
        return switch (value) {
            case "price-low" -> "Price: low to high";
            case "price-high" -> "Price: high to low";
            case "name" -> "Name: A to Z";
            default -> "Featured first";
        };
    }

    private void refresh() {
        try {
            String categoryId = category.getValue() == null ? "all" : category.getValue().id();
            Double priceLimit = maxPrice.getValue();
            List<CatalogueItem> results = catalogue.browse(
                    categoryId,
                    search.getValue(),
                    priceLimit,
                    sort.getValue()
            );
            products.setItems(results);
            count.setText("Showing " + results.size() + " of the existing 18 furniture items");
        } catch (RuntimeException exception) {
            products.setItems(List.of());
            count.setText("The furniture catalogue could not be loaded.");
            Notification.show("Catalogue error: " + exception.getMessage(), 5000, Notification.Position.MIDDLE);
        }
    }
}
