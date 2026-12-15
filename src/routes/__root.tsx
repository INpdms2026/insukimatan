import {
  HeadContent,
  Scripts,
  createRootRoute,
  Outlet,
  Link,
  useLocation,
  useNavigate,
} from '@tanstack/react-router'
import { useState, useEffect, createContext, useContext, useCallback } from 'react'
import { logout as identityLogout } from '@netlify/identity'
import {
  LayoutDashboard,
  FolderKanban,
  ClipboardEdit,
  ShieldCheck,
  FileText,
  BarChart3,
  Users,
  LogOut,
  Menu,
  ChevronRight,
  Bell,
  Activity,
} from 'lucide-react'
import '../styles.css'
import type { AuthUser } from '@/lib/types'
import { initializeData } from '@/lib/mockData'
import { authRequest } from '@/lib/auth-client'

// ─── Auth Context ────────────────────────────────────────────────────────────

interface AuthContextType {
  user: AuthUser | null
  logout: () => Promise<void>
  loading: boolean
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  logout: async () => {},
  loading: true,
})

export const useAuth = () => useContext(AuthContext)

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'SUKIMATAN AI – DILG Ilocos Norte' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-gray-50">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

// ─── Auth-aware Root Layout ───────────────────────────────────────────────────

function RootLayout() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [csrfToken, setCsrfToken] = useState('')
  const [loading, setLoading] = useState(true)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    initializeData()
    authRequest<AuthUser & { csrfToken: string }>('/api/auth/profile')
      .then((profile) => {
        setUser(profile)
        setCsrfToken(profile.csrfToken)
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const logout = useCallback(async () => {
    try {
      await authRequest('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrfToken }, body: '{}' })
    } catch {
      // Continue clearing the local Identity session even if server revocation fails.
    }
    try { await identityLogout() } catch { /* The server session is already revoked. */ }
    setUser(null)
    window.location.href = '/login'
  }, [csrfToken])

  useEffect(() => {
    if (!loading && !user && location.pathname !== '/login' && location.pathname !== '/register') {
      navigate({ to: '/login' })
    }
  }, [loading, user, location.pathname, navigate])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-900">
        <div className="text-center text-white">
          <Activity className="w-12 h-12 mx-auto mb-4 animate-pulse" />
          <p className="text-xl font-semibold">Loading SUKIMATAN AI...</p>
        </div>
      </div>
    )
  }

  if (location.pathname === '/login' || location.pathname === '/register') {
    return (
      <AuthContext.Provider value={{ user, logout, loading }}>
        <Outlet />
      </AuthContext.Provider>
    )
  }

  return (
    <AuthContext.Provider value={{ user, logout, loading }}>
      <AppShell>
        <Outlet />
      </AppShell>
    </AuthContext.Provider>
  )
}

// ─── App Shell (Sidebar + Header) ────────────────────────────────────────────

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'dilg_monitor', 'lgu_encoder', 'viewer'] },
  { to: '/projects', label: 'Projects', icon: FolderKanban, roles: ['admin', 'dilg_monitor', 'lgu_encoder', 'viewer'] },
  { to: '/project-update', label: 'Project Update', icon: ClipboardEdit, roles: ['admin', 'lgu_encoder'] },
  { to: '/compliance', label: 'Compliance', icon: ShieldCheck, roles: ['admin', 'dilg_monitor', 'lgu_encoder', 'viewer'] },
  { to: '/reports', label: 'Reports & PDF', icon: FileText, roles: ['admin', 'dilg_monitor', 'lgu_encoder', 'viewer'] },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, roles: ['admin', 'dilg_monitor', 'viewer'] },
  { to: '/admin', label: 'Admin Panel', icon: Users, roles: ['admin'] },
]

function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  const visibleNavItems = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role))

  const roleLabel: Record<string, string> = {
    admin: 'Administrator',
    dilg_monitor: 'DILG Monitor',
    lgu_encoder: 'LGU Encoder',
    viewer: 'Viewer',
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-blue-900 text-white flex flex-col transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo */}
        <div className="px-4 py-5 border-b border-blue-800">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 rounded-lg p-2">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="font-bold text-sm leading-tight">SUKIMATAN AI</p>
              <p className="text-blue-300 text-xs leading-tight">DILG Ilocos Norte</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const active = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-blue-200 hover:bg-blue-800 hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
                {active && <ChevronRight className="w-3 h-3 ml-auto" />}
              </Link>
            )
          })}
        </nav>

        {/* User info + logout */}
        <div className="p-4 border-t border-blue-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
              {user?.name.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <p className="text-xs text-blue-300 truncate">{user ? roleLabel[user.role] : ''}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 w-full text-blue-300 hover:text-white text-sm px-2 py-1.5 rounded hover:bg-blue-800 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-gray-900">
                {visibleNavItems.find((i) => i.to === location.pathname)?.label ?? 'SUKIMATAN AI'}
              </h1>
              <p className="text-xs text-gray-500 hidden sm:block">
                Smart Unified Knowledge-based Infrastructure Monitoring and Tracking AI Network
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 bg-blue-50 text-blue-800 text-xs font-medium px-3 py-1.5 rounded-full border border-blue-200">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              AI Monitoring Active
            </div>
            <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
