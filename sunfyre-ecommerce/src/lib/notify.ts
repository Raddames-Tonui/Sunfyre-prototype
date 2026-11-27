import { toast } from 'sonner'
import { apiMessage } from '@/lib/axiosClient'
export const notifyError = (e: unknown) => toast.error(typeof e === 'string' ? e : apiMessage(e))
