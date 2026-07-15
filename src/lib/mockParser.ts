export interface MockParsedItem {
  item: string;
  calories: number;
}

/**
 * Parses user input into food items and calorie estimates offline.
 * Utilizes standard food keywords, regex multiplier matching, and manual calorie overrides.
 */
export function mockParseFood(input: string): MockParsedItem[] {
  const normalized = input.toLowerCase().trim();
  if (!normalized) return [];

  // Check for non-food input patterns that shouldn't be logged
  const nonFoodPhrases = [
    'walked', 'miles', 'ran', 'gym', 'workout', 'sleep', 'tired', 
    'feeling', 'slept', 'hello', 'hey', 'test', 'hi', 'weather'
  ];
  if (nonFoodPhrases.some(phrase => normalized.includes(phrase) && !normalized.includes('eat') && !normalized.includes('ate'))) {
    // If it mentions typical exercises or non-food statements without eat/ate, return empty
    return [];
  }

  // Check if user specified a manual calorie override, e.g. "chicken salad 350 calories" or "350 kcal"
  const calRegex = /(\d+)\s*(?:cal|calories|kcal|cals)/i;
  const match = normalized.match(calRegex);
  if (match) {
    const calories = parseInt(match[1], 10);
    // Strip the calories part and use the rest as the item name
    let item = normalized.replace(calRegex, '').replace(/\s+/g, ' ').trim();
    item = item.replace(/^(a|an|some|for)\s+/i, '');
    item = item || 'Custom Food Log';
    
    // Capitalize first letter
    item = item.charAt(0).toUpperCase() + item.slice(1);
    return [{ item, calories }];
  }

  // Split by common dividers like comma, "and", "plus", or semicolons
  const parts = normalized.split(/,|\band\b|\bplus\b|;/);
  const items: MockParsedItem[] = [];

  // Local database of common items and base calories
  const foodDatabase: Record<string, number> = {
    apple: 80,
    banana: 105,
    orange: 60,
    egg: 70,
    eggs: 70,
    toast: 80,
    bread: 80,
    butter: 50,
    coffee: 5,
    'black coffee': 5,
    latte: 150,
    cappuccino: 120,
    tea: 2,
    milk: 120,
    pizza: 285,
    'pepperoni pizza': 300,
    burger: 450,
    hamburger: 450,
    cheeseburger: 535,
    fries: 365,
    'french fries': 365,
    salad: 120,
    chicken: 165,
    'chicken breast': 165,
    rice: 200,
    coke: 140,
    soda: 140,
    beer: 150,
    wine: 125,
    salmon: 200,
    steak: 400,
    pasta: 300,
    spaghetti: 350,
    cookie: 150,
    chocolate: 200,
    avocado: 160,
    tuna: 150,
    yogurt: 120,
    oatmeal: 150,
    'protein bar': 200,
    'protein shake': 250,
    sandwich: 350,
  };

  for (let part of parts) {
    part = part.trim();
    if (!part) continue;

    // Try to extract multiplier, e.g. "2 eggs" or "two eggs"
    let multiplier = 1;
    const numberMatch = part.match(/^(\d+)\s+(.+)$/);
    let foodText = part;

    if (numberMatch) {
      multiplier = parseInt(numberMatch[1], 10);
      foodText = numberMatch[2];
    } else {
      const wordNumbers: Record<string, number> = {
        one: 1, two: 2, three: 3, four: 4, five: 5,
        six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
        a: 1, an: 1, some: 1
      };
      
      const words = part.split(/\s+/);
      if (words.length > 1 && words[0] in wordNumbers) {
        multiplier = wordNumbers[words[0]];
        foodText = words.slice(1).join(' ');
      }
    }

    // Strip out adjectives and helper words
    const stripPhrases = [
      'large', 'medium', 'small', 'slice of', 'slices of', 
      'bowl of', 'glass of', 'plate of', 'cup of', 'cups of', 
      'portion of', 'serving of', 'can of', 'bottle of', 'some'
    ];
    
    let cleanedFood = foodText;
    for (const phrase of stripPhrases) {
      cleanedFood = cleanedFood.replace(new RegExp(`\\b${phrase}\\b`, 'g'), '');
    }
    cleanedFood = cleanedFood.replace(/\s+/g, ' ').trim();

    // Determine calories
    let calories = 250; // Default fallback calorie count
    let found = false;

    // Substring match in local database
    for (const [key, val] of Object.entries(foodDatabase)) {
      if (cleanedFood === key || cleanedFood.includes(key) || key.includes(cleanedFood)) {
        calories = val;
        found = true;
        break;
      }
    }

    // If it's a generic food item and not found in database, we use a sensible estimation
    items.push({
      item: part.charAt(0).toUpperCase() + part.slice(1),
      calories: calories * multiplier,
    });
  }

  return items;
}
