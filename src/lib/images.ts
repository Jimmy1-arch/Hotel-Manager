// Centralized mapping for food images across the application
// Ensures visual consistency and prevents duplicate/placeholder issues.

export const categoryImages: Record<string, string> = {
  "Breakfast Buffet": "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&h=600&fit=crop&auto=format",
  "Lunch Buffet":     "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&h=600&fit=crop&auto=format",
  "Dinner Buffet":    "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600&h=600&fit=crop&auto=format",
  Pizza:              "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&h=600&fit=crop&auto=format",
  Noodle:             "https://images.unsplash.com/photo-1617093727343-374698b1b08d?w=600&h=600&fit=crop&auto=format",
  Pasta:              "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=600&h=600&fit=crop&auto=format",
  Main:               "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=600&fit=crop&auto=format",
  Dessert:            "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?w=600&h=600&fit=crop&auto=format",
  Beverages:          "https://images.unsplash.com/photo-1544145945-f90425340c7e?w=600&h=600&fit=crop&auto=format",
};

export const itemImages: Record<string, string> = {
  // Breakfast & South Indian Specialties
  "Idli":             "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=400&h=400&fit=crop",
  "Vada":             "https://images.unsplash.com/photo-1730191843435-073792ba22bc?w=400&h=400&fit=crop",
  "Dosa":             "https://images.unsplash.com/photo-1743517894265-c86ab035adef?w=400&h=400&fit=crop",
  "Masala Dosa":      "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=400&h=400&fit=crop",
  "Appam":            "https://images.unsplash.com/photo-1631452180539-96aca7d48617?w=400&h=400&fit=crop&auto=format",
  "Puttu":            "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=400&h=400&fit=crop&auto=format",
  "Kerala Parotta":   "https://images.unsplash.com/photo-1590412200988-a436970781fa?w=400&h=400&fit=crop&auto=format",
  "Tomato Chutney":   "/food/tomato_chutney.png",
  "Coconut Chutney":  "/food/coconut_chutney.png",
  "Scrambled Eggs":   "/food/scrambled_eggs.png",
  "Omelette":         "/food/omelette.png",
  "Pancakes":         "/food/pancakes.png",
  "Waffles":          "https://images.unsplash.com/photo-1562376552-0d160a2f238d?w=400&h=400&fit=crop&auto=format",
  "Chutney":          "/food/coconut_chutney.png",
  "Croissant":        "https://images.unsplash.com/photo-1691480162735-9b91238080f6?w=400&h=400&fit=crop&auto=format",
  "Upma":             "https://images.unsplash.com/photo-1630409349197-b733a524b24e?w=400&h=400&fit=crop&auto=format",
  
  // Kerala & Indian Main Course
  "Kadala Curry":     "https://images.unsplash.com/photo-1613292443284-8d10ef9383fe?w=400&h=400&fit=crop&auto=format",
  "Thoran":           "https://images.unsplash.com/photo-1626500155551-8798e9069695?w=400&h=400&fit=crop&auto=format",
  "Biryani":          "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=400&h=400&fit=crop&auto=format",
  "Curd Curry":       "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&h=400&fit=crop&auto=format",
  "Moru Curry":       "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&h=400&fit=crop&auto=format",
  "Sambar":           "https://images.unsplash.com/photo-1568886875985-ef8a500f8d17?w=400&h=400&fit=crop",
  "Rasam":            "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&h=400&fit=crop&auto=format",
  "Fish Curry":       "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=400&h=400&fit=crop&auto=format",
  "Chicken Fry":      "https://images.unsplash.com/photo-1626074353765-517a681e40be?w=400&h=400&fit=crop&auto=format",
  "Roast Chicken":    "https://images.unsplash.com/photo-1598514983318-29141915b9d0?w=400&h=400&fit=crop&auto=format",
  "Grilled Chicken":  "https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=400&h=400&fit=crop&auto=format",
  "Palak Paneer":     "https://images.unsplash.com/photo-1631452180539-96aca7d48617?w=400&h=400&fit=crop&auto=format",
  
  // International & Others
  "Fried Rice":       "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=400&h=400&fit=crop&auto=format",
  "Dumplings":        "https://images.unsplash.com/photo-1496116216617-6535b39c58ad?w=400&h=400&fit=crop&auto=format",
  "Mashed Potatoes":  "https://images.unsplash.com/photo-1534939561126-755ec6177c91?w=400&h=400&fit=crop&auto=format",
  "Pasta":            "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=400&h=400&fit=crop&auto=format",
  "Penne Arrabbiata": "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=400&h=400&fit=crop&auto=format",
  "Sushi":            "https://images.unsplash.com/photo-1611143669185-af224c5e3252?w=400&h=400&fit=crop&auto=format",
  "Margherita":       "https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?w=400&h=400&fit=crop&auto=format",
  "BBQ Chicken":      "https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?w=400&h=400&fit=crop&auto=format",
  "Pizza":            "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&h=400&fit=crop&auto=format",
  
  // Desserts & Beverages
  "Ice Cream":        "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=400&h=400&fit=crop&auto=format",
  "Brownie":          "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&h=400&fit=crop&auto=format",
  "Payasam":          "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=400&h=400&fit=crop&auto=format",
  "Lassi":            "https://images.unsplash.com/photo-1571091655789-405eb7a3a3a8?w=400&h=400&fit=crop&auto=format",
};

export const avatarImage = "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&auto=format";

/**
 * Returns the best available image for a food item.
 * Falls back to category image, then base 'Main' category image.
 */
export function getFoodImage(name: string, category: string): string {
  const safeName = (name || "").trim().toLowerCase();
  const safeCategory = (category || "").trim();

  // Try exact mapping (case-insensitive)
  const exactMatch = Object.keys(itemImages).find(
    key => key.toLowerCase() === safeName
  );
  if (exactMatch) return itemImages[exactMatch];
  
  // Try partial mapping (e.g. "Chicken Fry" matches "Chicken")
  const partialMatch = Object.keys(itemImages)
    .sort((a, b) => b.length - a.length)
    .find(key => 
      safeName.includes(key.toLowerCase()) || 
      key.toLowerCase().includes(safeName)
    );

  if (partialMatch) return itemImages[partialMatch];

  return categoryImages[safeCategory] ?? categoryImages.Main;
}
