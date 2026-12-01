export const getDesignBudget = (items = [], catalogue = []) => {
  const categories = new Map();
  let total = 0;
  let quantity = 0;

  items.forEach((item) => {
    const catalogueItem = catalogue.find((entry) => entry.id === item.furnitureId);
    const unitPrice = Number(item.price ?? catalogueItem?.price ?? 0);
    const itemQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const subtotal = (Number.isFinite(unitPrice) ? unitPrice : 0) * itemQuantity;
    const categoryName = item.subcategoryName || item.categoryName || item.category || 'Uncategorized';
    const category = categories.get(categoryName) || { name: categoryName, quantity: 0, subtotal: 0 };

    category.quantity += itemQuantity;
    category.subtotal += subtotal;
    categories.set(categoryName, category);
    quantity += itemQuantity;
    total += subtotal;
  });

  return {
    quantity,
    total,
    categories: [...categories.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
};
