package com.arinterior.designer.service;

import com.arinterior.designer.domain.FurnitureCategory;
import com.arinterior.designer.domain.FurnitureItem;
import com.arinterior.designer.domain.FurnitureMetadata;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class FurnitureTaxonomy {
    private final List<FurnitureCategory> categories;
    private final Map<String, FurnitureCategory> categoryById;
    private final Map<String, FurnitureMetadata> itemMetadata;
    private final Map<String, String> modelPaths;

    public FurnitureTaxonomy() {
        List<FurnitureCategory> values = new ArrayList<>();
        Map<String, FurnitureCategory> byId = new LinkedHashMap<>();
        addRoom(values, byId, "living-room", "Living Room", new String[][]{
                {"living-sofas", "Sofas and Sectional Sofas"},
                {"living-armchairs", "Armchairs and Recliners"},
                {"living-coffee-tables", "Coffee Tables"},
                {"living-side-tables", "Side Tables"},
                {"living-tv-units", "TV Stands and TV Units"},
                {"living-consoles", "Consoles"},
                {"living-accent-stools", "Accent Stools"}
        });
        addRoom(values, byId, "bedroom", "Bedroom", new String[][]{
                {"bedroom-beds", "Beds"},
                {"bedroom-wardrobes", "Wardrobes"},
                {"bedroom-nightstands", "Nightstands"},
                {"bedroom-dressers", "Dressers"},
                {"bedroom-dressing-tables", "Dressing Tables"},
                {"bedroom-benches", "Bedroom Benches"}
        });
        addRoom(values, byId, "dining-room", "Dining Room", new String[][]{
                {"dining-tables", "Dining Tables"},
                {"dining-chairs", "Dining Chairs"},
                {"dining-bar-stools", "Bar Stools"},
                {"dining-sideboards", "Sideboards"},
                {"dining-display-cabinets", "Display Cabinets"}
        });
        addRoom(values, byId, "office", "Office", new String[][]{
                {"office-desks", "Office Desks"},
                {"office-chairs", "Office Chairs"},
                {"office-bookshelves", "Bookshelves"},
                {"office-filing-cabinets", "Filing Cabinets"},
                {"office-storage", "Storage Units"}
        });
        addRoom(values, byId, "bathroom", "Bathroom", new String[][]{
                {"bathroom-vanities", "Vanity Units"},
                {"bathroom-cabinets", "Bathroom Cabinets"},
                {"bathroom-mirrors", "Mirrors"},
                {"bathroom-shelves", "Shelves"}
        });
        addRoom(values, byId, "decorations", "Decorations", new String[][]{
                {"decor-plants", "Indoor Plants"},
                {"decor-vases", "Vases"},
                {"decor-table-lamps", "Table Lamps"},
                {"decor-floor-lamps", "Floor Lamps"},
                {"decor-books", "Books"},
                {"decor-rugs", "Rugs"},
                {"decor-wall-art", "Wall Art"},
                {"decor-clocks", "Clocks"},
                {"decor-accessories", "Decorative Accessories"}
        });
        categories = List.copyOf(values);
        categoryById = Map.copyOf(byId);

        Map<String, FurnitureMetadata> metadata = new LinkedHashMap<>();
        addItem(metadata, byId, "sofa-oslo-boucle", "living-sofas", "FLOOR", List.of(), null);
        addItem(metadata, byId, "sofa-bergen-linen", "living-sofas", "FLOOR", List.of(), null);
        addItem(metadata, byId, "sofa-aarhus-chaise", "living-sofas", "FLOOR", List.of(), null);
        addItem(metadata, byId, "sofa-gothenburg-daybed", "living-sofas", "FLOOR", List.of(), null);
        addItem(metadata, byId, "chair-stockholm-lounge", "living-armchairs", "FLOOR", List.of(), null);
        addItem(metadata, byId, "chair-helsinki-dining", "dining-chairs", "FLOOR", List.of(), null);
        addItem(metadata, byId, "chair-fjord-armchair", "living-armchairs", "FLOOR", List.of(), null);
        addItem(metadata, byId, "chair-lund-stool", "living-accent-stools", "FLOOR", List.of(), null);
        addItem(metadata, byId, "table-nordic-dining", "dining-tables", "FLOOR",
                List.of("TABLETOP", "DESK"), null);
        addItem(metadata, byId, "table-copenhagen-coffee", "living-coffee-tables", "FLOOR",
                List.of("TABLETOP"), null);
        addItem(metadata, byId, "table-malmo-nesting", "living-side-tables", "FLOOR",
                List.of("TABLETOP"), null);
        addItem(metadata, byId, "bed-visby-floating", "bedroom-beds", "FLOOR", List.of(), null);
        addItem(metadata, byId, "bed-reykjavik-upholstered", "bedroom-beds", "FLOOR", List.of(), null);
        addItem(metadata, byId, "bed-odense-tatami", "bedroom-beds", "FLOOR", List.of(), null);
        addItem(metadata, byId, "cupboard-aarhus-sideboard", "dining-sideboards", "FLOOR",
                List.of("TABLETOP", "CABINET"), null);
        addItem(metadata, byId, "cupboard-kalmar-wardrobe", "bedroom-wardrobes", "FLOOR", List.of(), null);
        addItem(metadata, byId, "decor-lumina-floor-lamp", "decor-floor-lamps", "FLOOR", List.of(), null);
        addItem(metadata, byId, "decor-lund-ceramic-vessel", "decor-vases", "TABLETOP",
                List.of("FLOOR", "TABLETOP", "SHELF", "DESK", "CABINET"), null);
        itemMetadata = Map.copyOf(metadata);

        modelPaths = Map.ofEntries(
                Map.entry("sofa-oslo-boucle", "/models/sofas/oslo-boucle/Sofa_01_1k.gltf"),
                Map.entry("sofa-bergen-linen", "/models/sofas/bergen-linen/sofa_02_1k.gltf"),
                Map.entry("sofa-aarhus-chaise", "/models/sofas/aarhus-chaise/sofa_03_1k.gltf"),
                Map.entry("sofa-gothenburg-daybed", "/models/sofas/gothenburg-daybed/chinese_sofa_1k.gltf"),
                Map.entry("chair-stockholm-lounge", "/models/chairs/stockholm-lounge/modern_arm_chair_01_1k.gltf"),
                Map.entry("chair-helsinki-dining", "/models/chairs/helsinki-dining/dining_chair_02_1k.gltf"),
                Map.entry("chair-fjord-armchair", "/models/chairs/fjord-armchair/mid_century_lounge_chair_1k.gltf"),
                Map.entry("chair-lund-stool", "/models/chairs/lund-stool/wooden_stool_02_1k.gltf"),
                Map.entry("table-nordic-dining", "/models/tables/nordic-dining/wooden_table_02_1k.gltf"),
                Map.entry("table-copenhagen-coffee", "/models/tables/copenhagen-coffee/modern_coffee_table_01_1k.gltf"),
                Map.entry("bed-visby-floating", "/models/beds/visby-floating/GothicBed_01_1k.gltf"),
                Map.entry("bed-reykjavik-upholstered", "/models/beds/reykjavik-upholstered/old_bed_frame_1k.gltf"),
                Map.entry("bed-odense-tatami", "/models/beds/odense-tatami/vintage_day_bed_1k.gltf"),
                Map.entry("cupboard-aarhus-sideboard", "/models/cupboards/aarhus-sideboard/modern_wooden_cabinet_1k.gltf"),
                Map.entry("cupboard-kalmar-wardrobe", "/models/cupboards/kalmar-wardrobe/vintage_cabinet_01_1k.gltf"),
                Map.entry("decor-lund-ceramic-vessel", "/models/decorations/lund-ceramic-vessel/ceramic_vase_01_1k.gltf")
        );
    }

    public List<FurnitureCategory> categories() {
        return categories;
    }

    public FurnitureCategory category(String id) {
        return categoryById.get(id);
    }

    public FurnitureMetadata metadata(FurnitureItem item) {
        FurnitureMetadata configured = itemMetadata.get(item.id());
        FurnitureCategory category = configured == null ? null : configured.category();
        if (category == null) {
            return new FurnitureMetadata(
                    new FurnitureCategory("uncategorized", "Uncategorized", "", "Uncategorized"),
                    "FLOOR",
                    List.of("FLOOR"),
                    List.of(),
                    item.width() / 100,
                    item.height() / 100,
                    item.depth() / 100
            );
        }
        return new FurnitureMetadata(
                category,
                configured.placementType(),
                configured.supportedSurfaces(),
                configured.surfaceTypes(),
                item.width() / 100,
                item.height() / 100,
                item.depth() / 100
        );
    }

    public String modelPath(String furnitureId) {
        return modelPaths.get(furnitureId);
    }

    public boolean isReferenceModel(String furnitureId) {
        return modelPaths.containsKey(furnitureId);
    }

    private void addRoom(
            List<FurnitureCategory> values,
            Map<String, FurnitureCategory> byId,
            String roomId,
            String roomName,
            String[][] categoryValues
    ) {
        for (String[] value : categoryValues) {
            FurnitureCategory category = new FurnitureCategory(value[0], value[1], roomId, roomName);
            values.add(category);
            byId.put(category.id(), category);
        }
    }

    private void addItem(
            Map<String, FurnitureMetadata> metadata,
            Map<String, FurnitureCategory> categoriesById,
            String furnitureId,
            String categoryId,
            String placementType,
            List<String> surfaceTypes,
            List<String> supportedSurfaces
    ) {
        List<String> supported = supportedSurfaces == null ? List.of(placementType) : supportedSurfaces;
        metadata.put(furnitureId, new FurnitureMetadata(
                categoriesById.get(categoryId),
                placementType,
                supported,
                surfaceTypes,
                0,
                0,
                0
        ));
    }
}
