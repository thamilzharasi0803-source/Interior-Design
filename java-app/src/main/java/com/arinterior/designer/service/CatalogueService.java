package com.arinterior.designer.service;

import com.arinterior.designer.domain.CatalogueItem;
import com.arinterior.designer.domain.FurnitureColor;
import com.arinterior.designer.domain.FurnitureItem;
import com.arinterior.designer.persistence.FurnitureRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class CatalogueService {
    private static final TypeReference<List<FurnitureColor>> COLOR_LIST = new TypeReference<>() {};
    private final FurnitureRepository furniture;
    private final FurnitureTaxonomy taxonomy;
    private final ObjectMapper objectMapper;

    public CatalogueService(
            FurnitureRepository furniture,
            FurnitureTaxonomy taxonomy,
            ObjectMapper objectMapper
    ) {
        this.furniture = furniture;
        this.taxonomy = taxonomy;
        this.objectMapper = objectMapper;
    }

    public List<CatalogueItem> browse(
            String category,
            String search,
            Double maxPrice,
            String sortBy
    ) {
        return furniture.findAll(search, maxPrice, sortBy).stream()
                .filter(item -> categoryMatches(category, item))
                .map(this::toCatalogueItem)
                .toList();
    }

    public Optional<CatalogueItem> findById(String id) {
        return furniture.findById(id).map(this::toCatalogueItem);
    }

    private boolean categoryMatches(String category, FurnitureItem item) {
        if (category == null || category.isBlank() || "all".equals(category)) {
            return true;
        }
        var metadata = taxonomy.metadata(item);
        if (taxonomy.category(category) != null) {
            return metadata.category().id().equals(category);
        }
        return item.category().equalsIgnoreCase(category);
    }

    private CatalogueItem toCatalogueItem(FurnitureItem item) {
        try {
            List<FurnitureColor> colors = item.availableColors() == null
                    ? List.of()
                    : objectMapper.readValue(item.availableColors(), COLOR_LIST);
            String modelUrl = taxonomy.modelPath(item.id());
            if (modelUrl == null && isModelUrl(item.modelUrl())) {
                modelUrl = item.modelUrl().trim();
            }
            return new CatalogueItem(
                    item,
                    taxonomy.metadata(item),
                    colors,
                    modelUrl,
                    taxonomy.isReferenceModel(item.id())
            );
        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Invalid availableColors JSON for furniture " + item.id(),
                    exception
            );
        }
    }

    private boolean isModelUrl(String value) {
        return value != null
                && value.matches("(?i)^(https?://|/|\\.{1,2}/).+\\.(glb|gltf)(?:[?#].*)?$");
    }
}
