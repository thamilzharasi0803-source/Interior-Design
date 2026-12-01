package com.arinterior.designer.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FurnitureTaxonomyTest {
    private final FurnitureTaxonomy taxonomy = new FurnitureTaxonomy();

    @Test
    void includesEveryRequestedRoomCategory() {
        var names = taxonomy.categories().stream()
                .map(category -> category.name())
                .toList();

        assertThat(names).contains(
                "Sofas and Sectional Sofas",
                "Armchairs and Recliners",
                "Coffee Tables",
                "Side Tables",
                "TV Stands and TV Units",
                "Consoles",
                "Beds",
                "Wardrobes",
                "Nightstands",
                "Dressers",
                "Dressing Tables",
                "Bedroom Benches",
                "Dining Tables",
                "Dining Chairs",
                "Bar Stools",
                "Sideboards",
                "Display Cabinets",
                "Office Desks",
                "Office Chairs",
                "Bookshelves",
                "Filing Cabinets",
                "Storage Units",
                "Vanity Units",
                "Bathroom Cabinets",
                "Mirrors",
                "Shelves",
                "Indoor Plants",
                "Vases",
                "Table Lamps",
                "Floor Lamps",
                "Books",
                "Rugs",
                "Wall Art",
                "Clocks",
                "Decorative Accessories"
        );
    }

    @Test
    void mapsExistingSurfaceCapableProductsWithoutInventingInventory() {
        var vase = taxonomy.categories().stream()
                .filter(category -> category.id().equals("decor-vases"))
                .findFirst()
                .orElseThrow();

        assertThat(vase.name()).isEqualTo("Vases");
        assertThat(taxonomy.modelPath("table-malmo-nesting")).isNull();
        assertThat(taxonomy.modelPath("decor-lumina-floor-lamp")).isNull();
        assertThat(taxonomy.modelPath("sofa-oslo-boucle")).endsWith(".gltf");
    }
}
