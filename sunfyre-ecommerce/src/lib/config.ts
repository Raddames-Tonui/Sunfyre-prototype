export const CONFIG = {
  BASE_API_URL: (import.meta.env.VITE_BASE_API_URL as string | undefined) ?? 'http://localhost:2020/api',
  APP_ID: ((import.meta.env.VITE_APP_ID as string | undefined)?.trim().toUpperCase()) || 'ECOMMERCE',
}
