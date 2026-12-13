import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CATEGORY_TREE_KEY, fetchCategoryTree } from '@/api/catalog';

/**
 * One request feeds every category consumer.
 *   tree  every active category, nested
 *   menu  only categories flagged "show on menu" (top level and sub level), like the Laravel header
 *   flat  every category in one list (search suggestions)
 */
export default function useCategories() {
  const query = useQuery({ queryKey: CATEGORY_TREE_KEY, queryFn: fetchCategoryTree, staleTime: 5 * 60_000 });

  return useMemo(() => {
    const tree = query.data ?? [];
    const menu = tree
      .filter((category) => category.showOnMenu)
      .map((category) => ({ ...category, children: (category.children ?? []).filter((child) => child.showOnMenu) }));

    const flat = [];
    const walk = (nodes) =>
      nodes.forEach((node) => {
        flat.push(node);
        walk(node.children ?? []);
      });
    walk(tree);

    return { tree, menu, flat, isLoading: query.isLoading };
  }, [query.data, query.isLoading]);
}