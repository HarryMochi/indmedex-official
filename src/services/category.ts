const categoryRules: Array<{ keywords: string[]; category: string }> = [
  { keywords: ["pain", "ibuprofen", "paracetamol", "acetaminophen"], category: "Pain Relief" },
  { keywords: ["vitamin", "supplement", "omega", "zinc"], category: "Vitamins & Supplements" },
  { keywords: ["cold", "flu", "cough", "syrup"], category: "Cold & Flu" },
  { keywords: ["bandage", "antiseptic", "first aid", "gauze"], category: "First Aid" },
  { keywords: ["allergy", "antihistamine"], category: "Allergy" },
  { keywords: ["digest", "stomach", "antacid", "probiotic"], category: "Digestive Health" }
];

export function assignCategory(productName: string): string {
  const normalized = productName.toLowerCase();

  for (const rule of categoryRules) {
    if (rule.keywords.some((keyword) => normalized.includes(keyword))) {
      return rule.category;
    }
  }

  return "General Medicine";
}

export function deriveBrand(productName: string): string {
  const [first] = productName.trim().split(/\s+/);
  if (!first) {
    return "Unknown";
  }

  return first[0].toUpperCase() + first.slice(1).toLowerCase();
}
