import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  Activity,
  RefreshCw,
  ArrowRight,
} from 'lucide-react'
import { getProjects, formatDate, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { Project } from '@/lib/types'
import { useAuth } from './__root'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend)

export const Route = createFileRoute('/')({
  component: Dashboard,
})

function StatusBadge({ status }: { status: 'green' | 'yellow' | 'red' }) {
  const cfg = {
    green: { label: 'On Track', cls: 'bg-green-100 text-green-800 border-green-300' },
    yellow: { label: 'Needs Monitoring', cls: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
    red: { label: 'Critical', cls: 'bg-red-100 text-red-800 border-red-300' },
  }
  const c = cfg[status]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'green' ? 'bg-green-500' : status === 'yellow' ? 'bg-yellow-500' : 'bg-red-500'}`} />
      {c.label}
    </span>
  )
}

function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="w-full bg-gray-200 rounded-full h-2">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  )
}

function Dashboard() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setProjects(getProjects())
    setMounted(true)
  }, [])

  // Filter by LGU for encoders
  const visibleProjects = user?.role === 'lgu_encoder' ? projects.filter((p) => p.lgu === user.lgu) : projects

  const total = visibleProjects.length
  const ongoing = visibleProjects.filter((p) => p.status === 'ongoing').length
  const completed = visibleProjects.filter((p) => p.status === 'completed').length
  const delayed = visibleProjects.filter((p) => p.status === 'delayed').length

  const greenCount = visibleProjects.filter((p) => p.aiStatus === 'green').length
  const yellowCount = visibleProjects.filter((p) => p.aiStatus === 'yellow').length
  const redCount = visibleProjects.filter((p) => p.aiStatus === 'red').length

  const avgCompliance = total > 0
    ? Math.round(visibleProjects.reduce((acc, p) => {
        const uploaded = p.complianceDocs.filter((d) => d.uploaded).length
        return acc + (uploaded / Math.max(p.complianceDocs.length, 1)) * 100
      }, 0) / total)
    : 0

  // LGU ranking
  const lguStats = ILOCOS_NORTE_LGUS.map((lgu) => {
    const lguProjects = projects.filter((p) => p.lgu === lgu)
    if (!lguProjects.length) return null
    const avgPhysical = Math.round(lguProjects.reduce((a, p) => a + p.physicalProgress, 0) / lguProjects.length)
    const comp = Math.round(
      lguProjects.reduce((a, p) => {
        const uploaded = p.complianceDocs.filter((d) => d.uploaded).length
        return a + (uploaded / Math.max(p.complianceDocs.length, 1)) * 100
      }, 0) / lguProjects.length,
    )
    const critical = lguProjects.filter((p) => p.aiStatus === 'red').length
    return { lgu, projects: lguProjects.length, avgPhysical, comp, critical }
  }).filter(Boolean) as { lgu: string; projects: number; avgPhysical: number; comp: number; critical: number }[]

  lguStats.sort((a, b) => b.comp - a.comp)

  // Recent updates
  const recentUpdates = [...visibleProjects]
    .sort((a, b) => new Date(b.lastUpdate).getTime() - new Date(a.lastUpdate).getTime())
    .slice(0, 5)

  // Critical alerts
  const alerts = visibleProjects.filter((p) => p.aiStatus === 'red' || p.aiStatus === 'yellow').slice(0, 5)

  // Chart data
  const progressChartData = {
    labels: lguStats.slice(0, 8).map((l) => l.lgu),
    datasets: [
      {
        label: 'Physical Progress (%)',
        data: lguStats.slice(0, 8).map((l) => l.avgPhysical),
        backgroundColor: 'rgba(37, 99, 235, 0.8)',
        borderRadius: 6,
      },
      {
        label: 'Compliance (%)',
        data: lguStats.slice(0, 8).map((l) => l.comp),
        backgroundColor: 'rgba(16, 185, 129, 0.8)',
        borderRadius: 6,
      },
    ],
  }

  const aiStatusData = {
    labels: ['On Track', 'Needs Monitoring', 'Critical'],
    datasets: [{
      data: [greenCount, yellowCount, redCount],
      backgroundColor: ['rgba(34, 197, 94, 0.85)', 'rgba(234, 179, 8, 0.85)', 'rgba(239, 68, 68, 0.85)'],
      borderWidth: 0,
    }],
  }

  const stats = [
    { label: 'Total Projects', value: total, icon: FolderKanban, color: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700' },
    { label: 'Ongoing', value: ongoing, icon: RefreshCw, color: 'bg-amber-500', bg: 'bg-amber-50', text: 'text-amber-700' },
    { label: 'Completed', value: completed, icon: CheckCircle2, color: 'bg-green-500', bg: 'bg-green-50', text: 'text-green-700' },
    { label: 'Delayed', value: delayed, icon: Clock, color: 'bg-red-500', bg: 'bg-red-50', text: 'text-red-700' },
    { label: 'Compliance Rate', value: `${avgCompliance}%`, icon: TrendingUp, color: 'bg-purple-500', bg: 'bg-purple-50', text: 'text-purple-700' },
    { label: 'Critical Projects', value: redCount, icon: AlertTriangle, color: 'bg-red-600', bg: 'bg-red-50', text: 'text-red-700' },
  ]

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Welcome */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Welcome, {user?.name}!</h2>
          <p className="text-sm text-gray-500 mt-0.5">Infrastructure Project Monitoring Dashboard — Ilocos Norte</p>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-xs text-gray-500">Last updated</p>
          <p className="text-sm font-medium text-gray-700">{new Date().toLocaleDateString('en-PH', { dateStyle: 'long' })}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((s) => (
          <div key={s.label} className={`${s.bg} rounded-xl p-4 border border-gray-100`}>
            <div className={`${s.color} rounded-lg p-2 w-fit mb-2`}>
              <s.icon className="w-4 h-4 text-white" />
            </div>
            <p className={`text-2xl font-bold ${s.text}`}>{s.value}</p>
            <p className="text-xs text-gray-600 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Charts row */}
      {mounted && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">LGU Progress Overview</h3>
            <Bar
              data={progressChartData}
              options={{
                responsive: true,
                plugins: { legend: { position: 'top', labels: { font: { size: 11 } } } },
                scales: {
                  y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } },
                  x: { ticks: { font: { size: 10 } } },
                },
              }}
            />
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">AI Monitoring Status</h3>
            <Doughnut
              data={aiStatusData}
              options={{
                responsive: true,
                plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } },
                cutout: '65%',
              }}
            />
            <div className="mt-3 flex justify-around text-center">
              <div>
                <p className="text-lg font-bold text-green-600">{greenCount}</p>
                <p className="text-xs text-gray-500">On Track</p>
              </div>
              <div>
                <p className="text-lg font-bold text-yellow-600">{yellowCount}</p>
                <p className="text-xs text-gray-500">Monitoring</p>
              </div>
              <div>
                <p className="text-lg font-bold text-red-600">{redCount}</p>
                <p className="text-xs text-gray-500">Critical</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alerts + Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Project Alerts */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-red-500" /> AI Project Alerts
            </h3>
            <Link to="/projects" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">No alerts at this time.</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((p) => (
                <div key={p.id} className={`rounded-lg p-3 border ${p.aiStatus === 'red' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-900 truncate">{p.name}</p>
                      <p className="text-xs text-gray-500">{p.lgu}</p>
                    </div>
                    <StatusBadge status={p.aiStatus} />
                  </div>
                  <p className="text-xs text-gray-600 mt-1.5">{p.aiRemarks}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Updates */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900">Recent Project Updates</h3>
            <Link to="/projects" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentUpdates.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${p.aiStatus === 'green' ? 'bg-green-500' : p.aiStatus === 'yellow' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-gray-900 truncate">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.lgu} · {formatDate(p.lastUpdate)}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-semibold text-blue-700">{p.physicalProgress}%</p>
                  <p className="text-xs text-gray-400">Physical</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* LGU Ranking Table */}
      {user?.role !== 'lgu_encoder' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">LGU Compliance & Progress Ranking</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">Rank</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">LGU</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">Projects</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide min-w-[140px]">Avg. Physical</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide min-w-[140px]">Compliance</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">Critical</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lguStats.map((row, i) => (
                  <tr key={row.lgu} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${i < 3 ? 'bg-blue-800 text-white' : 'bg-gray-100 text-gray-600'}`}>{i + 1}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{row.lgu}</td>
                    <td className="px-4 py-3 text-center text-gray-600">{row.projects}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={row.avgPhysical} color="bg-blue-500" />
                        <span className="text-xs font-medium w-10 text-right">{row.avgPhysical}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={row.comp} color={row.comp >= 80 ? 'bg-green-500' : row.comp >= 60 ? 'bg-yellow-500' : 'bg-red-500'} />
                        <span className="text-xs font-medium w-10 text-right">{row.comp}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {row.critical > 0 ? (
                        <span className="inline-flex items-center justify-center px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">{row.critical}</span>
                      ) : (
                        <span className="text-green-600 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/projects', label: 'View All Projects', icon: FolderKanban, color: 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100' },
          { to: '/project-update', label: 'Submit Update', icon: Activity, color: 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100' },
          { to: '/compliance', label: 'Compliance Check', icon: CheckCircle2, color: 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100' },
          { to: '/reports', label: 'Generate Report', icon: TrendingUp, color: 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100' },
        ].map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={`flex items-center gap-3 p-4 rounded-xl border ${link.color} transition-colors`}
          >
            <link.icon className="w-5 h-5" />
            <span className="text-sm font-medium">{link.label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
