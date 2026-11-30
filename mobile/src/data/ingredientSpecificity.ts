const BROAD_INGREDIENT_SUGGESTIONS: Record<string, string[]> = {
  pasta: ['spaghetti', 'penne', 'fettuccine', 'macaroni', 'rigatoni'],
  noodles: ['spaghetti', 'ramen noodles', 'rice noodles', 'egg noodles'],
  cheese: ['cheddar', 'mozzarella', 'parmesan', 'feta', 'cream cheese'],
  meat: ['chicken breast', 'ground beef', 'pork chop', 'bacon', 'turkey'],
  chicken: ['chicken breast', 'chicken thighs', 'ground chicken', 'rotisserie chicken'],
  beef: ['ground beef', 'beef steak', 'stew beef'],
  pork: ['pork chop', 'bacon', 'ground pork', 'ham'],
  fish: ['salmon', 'tuna', 'cod', 'tilapia'],
  seafood: ['shrimp', 'salmon', 'tuna', 'crab'],
  oil: ['olive oil', 'vegetable oil', 'sesame oil', 'canola oil'],
  sauce: ['tomato sauce', 'soy sauce', 'hot sauce', 'pesto', 'bbq sauce'],
  beans: ['black beans', 'kidney beans', 'pinto beans', 'chickpeas'],
  rice: ['white rice', 'brown rice', 'jasmine rice', 'basmati rice'],
  bread: ['white bread', 'sourdough', 'whole wheat bread', 'baguette'],
  milk: ['whole milk', 'skim milk', 'almond milk', 'oat milk'],
  pepper: ['black pepper', 'bell pepper', 'jalapeno', 'chili flakes'],
  peppers: ['bell pepper', 'jalapeno', 'poblano pepper'],
  nuts: ['almonds', 'walnuts', 'peanuts', 'cashews', 'pecans'],
  berries: ['strawberries', 'blueberries', 'raspberries', 'blackberries'],
  greens: ['spinach', 'kale', 'romaine lettuce', 'arugula'],
  lettuce: ['romaine lettuce', 'iceberg lettuce', 'butter lettuce'],
  vinegar: ['balsamic vinegar', 'apple cider vinegar', 'white vinegar', 'rice vinegar'],
  flour: ['all-purpose flour', 'whole wheat flour', 'almond flour'],
  sugar: ['white sugar', 'brown sugar', 'powdered sugar'],
};

const FOOD_KEYWORDS = new Set([
  'apple', 'apples', 'apricot', 'arugula', 'asparagus', 'avocado', 'bacon', 'bagel', 'baguette',
  'banana', 'bananas', 'basil', 'bass', 'bean', 'beans', 'beef', 'beer', 'beet', 'beets',
  'bell pepper', 'berries', 'berry', 'blackberry', 'blackberries', 'blueberry', 'blueberries',
  'bok choy', 'bologna', 'bread', 'broccoli', 'broth', 'brownie', 'brussels', 'butter',
  'buttermilk', 'cabbage', 'cake', 'canola', 'cantaloupe', 'capers', 'carrot', 'carrots',
  'cashew', 'cashews', 'cauliflower', 'celery', 'cereal', 'cheddar', 'cheese', 'cherry',
  'cherries', 'chia', 'chicken', 'chickpea', 'chickpeas', 'chili', 'chives', 'chocolate',
  'cilantro', 'cinnamon', 'clam', 'clams', 'coconut', 'cod', 'coffee', 'collard', 'corn',
  'cornmeal', 'cornstarch', 'cottage', 'couscous', 'crab', 'cracker', 'crackers', 'cranberry',
  'cranberries', 'cream', 'cucumber', 'cumin', 'curry', 'date', 'dates', 'dill', 'dough',
  'dressing', 'duck', 'edamame', 'egg', 'eggplant', 'eggs', 'espresso', 'feta', 'fettuccine',
  'fig', 'figs', 'fillet', 'fish', 'flour', 'fructose', 'fruit', 'garlic', 'ginger', 'goat',
  'gouda', 'grape', 'grapes', 'grapefruit', 'gravy', 'greens', 'grits', 'guacamole',
  'ham', 'hamburger', 'hazelnut', 'herb', 'herbs', 'honey', 'horseradish', 'hot dog', 'hummus',
  'ice cream', 'jalapeno', 'jam', 'jelly', 'juice', 'kale', 'ketchup', 'kiwi', 'lamb', 'lard',
  'lasagna', 'leek', 'leeks', 'lemon', 'lemons', 'lentil', 'lentils', 'lettuce', 'lime', 'limes',
  'linguine', 'lobster', 'macaroni', 'mango', 'maple', 'margarine', 'marinara', 'marshmallow',
  'mayo', 'mayonnaise', 'meat', 'meatball', 'melon', 'milk', 'mint', 'miso', 'molasses',
  'mozzarella', 'mushroom', 'mushrooms', 'mussel', 'mussels', 'mustard', 'noodle', 'noodles',
  'nut', 'nutmeg', 'nuts', 'oat', 'oatmeal', 'oats', 'oil', 'okra', 'olive', 'olives', 'onion',
  'onions', 'orange', 'oregano', 'orzo', 'oyster', 'pancake', 'papaya', 'paprika', 'parmesan',
  'parsley', 'parsnip', 'pasta', 'pastry', 'peach', 'peaches', 'peanut', 'peanuts', 'pear',
  'pears', 'pea', 'peas', 'pecan', 'pecans', 'penne', 'pepper', 'pepperoni', 'peppers', 'pesto',
  'pickle', 'pickles', 'pie', 'pine nut', 'pineapple', 'pistachio', 'pita', 'pizza', 'plum',
  'pomegranate', 'pork', 'potato', 'potatoes', 'poultry', 'prawn', 'pretzel', 'prosciutto',
  'provolone', 'prune', 'pudding', 'pumpkin', 'quinoa', 'radish', 'raisin', 'raisins', 'ramen',
  'ranch', 'raspberry', 'raspberries', 'ravioli', 'relish', 'rhubarb', 'rice', 'ricotta',
  'rigatoni', 'roast', 'romaine', 'rosemary', 'rum', 'rye', 'saffron', 'sage', 'salad',
  'salami', 'salmon', 'salsa', 'salt', 'sardine', 'sauce', 'sausage', 'scallion', 'scallions',
  'scallop', 'scallops', 'sesame', 'shallot', 'shallots', 'shrimp', 'sirloin', 'snapper',
  'soda', 'sorbet', 'soup', 'sourdough', 'soy', 'spaghetti', 'spinach', 'squash', 'sriracha',
  'steak', 'stock', 'strawberry', 'strawberries', 'sugar', 'sweet potato', 'swiss', 'syrup',
  'taco', 'tahini', 'tangerine', 'tarragon', 'tea', 'tempeh', 'thyme', 'tilapia', 'toast',
  'tofu', 'tomato', 'tomatoes', 'tortellini', 'tortilla', 'trout', 'tuna', 'turkey', 'turmeric',
  'turnip', 'vanilla', 'veal', 'vegetable', 'vegetables', 'venison', 'vinegar', 'vodka',
  'waffle', 'walnut', 'walnuts', 'water', 'watercress', 'watermelon', 'wheat', 'whey', 'wine',
  'yam', 'yams', 'yeast', 'yogurt', 'zucchini',
]);

/**
 * Returns true only if the input contains a recognized food ingredient keyword.
 */
export function isPlausibleFoodIngredient(input: string): boolean {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.length < 2) return false;
  if (!/[a-z]/.test(trimmed)) return false;
  if (/^https?:\/\/|www\.|@/.test(trimmed)) return false;
  if (FOOD_KEYWORDS.has(trimmed)) return true;
  const words = trimmed.split(/\s+/);
  return words.some((word) => FOOD_KEYWORDS.has(word));
}

/**
 * Returns specific ingredient suggestions if the input is too broad,
 * or null if the ingredient is specific enough.
 */
export function getBroadIngredientSuggestions(input: string): string[] | null {
  const key = input.trim().toLowerCase();
  if (!key) return null;
  return BROAD_INGREDIENT_SUGGESTIONS[key] ?? null;
}
