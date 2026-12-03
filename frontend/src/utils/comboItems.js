const COMBO_ITEMS_MAP = {
  '1. snack combo': ['Classic Crispy Chicken Burger', 'Any Mojito (Mint / Blue Lagoon / Strawberry)'],
  '2. fries combo': ['Boneless Fried Chicken (100g)', 'French Fries', 'Any Mojito'],
  '3. best seller combo': ['Boneless Fried Chicken (100g)', 'Peri Peri Fries', 'Any Thickshake (480ml)'],
  '4. burger feast': ['Double Chicken Burger', 'French Fries', 'Any Mojito'],
  '5. share combo': ['2 × Boneless Fried Chicken (100g each)', '2 × French Fries', '2 × Mojitos'],
  '6. choco special combo': ['Chicken Loaded Fries', 'Any Thickshake (480ml)'],
  'launch offer: french fries (with burger)': ['Buy any Burger', 'Get French Fries at ₹39'],
}

export function getComboItems(product) {
  if (!product) return []
  const key = String(product.name || '').trim().toLowerCase()
  if (COMBO_ITEMS_MAP[key]) return COMBO_ITEMS_MAP[key]

  const isCombo =
    key.includes('combo') ||
    key.includes('feast') ||
    key.includes('launch offer') ||
    String(product.category || product.categoryName || '').toLowerCase().includes('combo')

  if (!isCombo) return []

  const raw = product.ingredients || product.description || ''
  return raw
    .split(/[,+]/)
    .map((s) => s.trim())
    .filter(Boolean)
}
