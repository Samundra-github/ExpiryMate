import { ItemCategory, ItemUnit, MealSuggestion, RestockSuggestion, UNITS } from '../types';

export interface CategorySuggestionResult {
  category: ItemCategory;
  suggestedUnit: ItemUnit;
  reason: string;
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'AI suggestions are temporarily unavailable.',
    );
  }
  return data as T;
}

export async function suggestItemCategory(itemName: string): Promise<CategorySuggestionResult> {
  const data = await postJson<{
    category: ItemCategory;
    suggestedUnit: string;
    reason: string;
  }>('/api/ai/categorize', { itemName });

  const safeUnit = (UNITS as readonly string[]).includes(data.suggestedUnit)
    ? (data.suggestedUnit as ItemUnit)
    : 'pcs';

  return {
    category: data.category,
    suggestedUnit: safeUnit,
    reason: data.reason || '',
  };
}

export async function fetchMealIdeas(expiringFoodNames: string[]): Promise<MealSuggestion[]> {
  const data = await postJson<{ recipes: MealSuggestion[] }>('/api/ai/meal-ideas', {
    items: expiringFoodNames,
  });
  return Array.isArray(data.recipes) ? data.recipes : [];
}

export async function fetchRestockSuggestions(
  historyItems: string[],
  currentShopping: string[],
): Promise<RestockSuggestion[]> {
  const data = await postJson<{ suggestions: RestockSuggestion[] }>(
    '/api/ai/restock-suggestions',
    {
      historyItems,
      currentShopping,
    },
  );
  return Array.isArray(data.suggestions) ? data.suggestions : [];
}
