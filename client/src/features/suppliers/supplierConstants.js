export const SUPPLIER_TYPE_OPTIONS = [
  { value: 'fruits', label: 'Fruits' },
  { value: 'vegetables_herbs', label: 'Vegetables & Herbs' },
  { value: 'dairy_products', label: 'Dairy Products' },
  { value: 'sweeteners', label: 'Sweeteners' },
  { value: 'beverage_ingredients', label: 'Beverage Ingredients' },
  { value: 'bottles', label: 'Bottles' },
  { value: 'bottle_caps_closures', label: 'Bottle Caps & Closures' },
  { value: 'labels_seals', label: 'Labels & Seals' },
  { value: 'packaging_materials', label: 'Packaging Materials' },
  { value: 'processing_supplies', label: 'Processing Supplies' },
];

const LEGACY_TYPE_LABELS = {
  ingredient: 'Ingredient (Legacy)',
  bottle: 'Bottle (Legacy)',
  cap: 'Cap (Legacy)',
  label: 'Label (Legacy)',
  packaging: 'Packaging (Legacy)',
  other: 'Other (Legacy)',
};

export function getSupplierTypeLabel(value) {
  const found = SUPPLIER_TYPE_OPTIONS.find((opt) => opt.value === value);
  if (found) return found.label;
  return LEGACY_TYPE_LABELS[value] || value || '—';
}
