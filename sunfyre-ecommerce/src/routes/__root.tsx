import React, { Suspense } from 'react'
import { createRootRoute, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import { Navbar } from '@/components/layout/Navbar'
import { AnnouncementBar } from '@/components/layout/AnnouncementBar'
import { Footer } from '@/components/layout/Footer'
import { CartDrawer } from '@/components/cart/CartDrawer'
import { GateGuard } from '@/auth/GateGuard'
import { IdleGuard } from '@/auth/IdleGuard'

function RootLayout() {
  return (
    <div className="page-wrapper">
      <GateGuard />
      <IdleGuard />
      <AnnouncementBar />
      <Navbar />
      <CartDrawer />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
      <Suspense>
        <TanStackRouterDevtools position="bottom-right" />
      </Suspense>
    </div>
  )
}

export const Route = createRootRoute({ component: RootLayout })
