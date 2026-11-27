import { useQuery } from '@tanstack/react-query'
import { fetchProducts, fetchProductById, fetchCategories, fetchFeaturedProducts } from '@/lib/api'
import { useUIStore } from '@/store/uiStore'

export const useProducts = () => {
  const { activeCategory, searchQuery, sortBy, priceRange } = useUIStore()
  return useQuery({
    queryKey: ['products', activeCategory, searchQuery, sortBy, priceRange],
    queryFn: () => fetchProducts({ category: activeCategory, search: searchQuery, sortBy, priceRange }),
    staleTime: 1000 * 60 * 5,
  })
}

export const useProduct = (id: string) =>
  useQuery({
    queryKey: ['product', id],
    queryFn: () => fetchProductById(id),
    staleTime: 1000 * 60 * 5,
    enabled: !!id,
  })

export const useCategories = () =>
  useQuery({ queryKey: ['categories'], queryFn: fetchCategories, staleTime: Infinity })

export const useFeaturedProducts = () =>
  useQuery({ queryKey: ['featured'], queryFn: fetchFeaturedProducts, staleTime: 1000 * 60 * 5 })
