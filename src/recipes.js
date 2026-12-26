export const key = (a, b) => [a, b].sort().join('+');
export const buildIndex = recipes => new Map(recipes.map(([a, b, r]) => [key(a, b), r]));
