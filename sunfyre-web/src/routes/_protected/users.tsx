import { createFileRoute } from '@tanstack/react-router'
import {UsersPagedPage} from "@/pages/UsersPagedPage.tsx";

export const Route = createFileRoute('/_protected/users')({
  component: UsersPagedPage,
})

