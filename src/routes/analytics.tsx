import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Bar, Line, Doughnut } from 'react-chartjs-2'
import { getProjects, ILOCOS_NORTE_LGUS, formatCurrency } from '@/lib/mockData'
import type { Project } from '@/lib/types'
import { useAuth } from './__root'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler)

export const Route = createFileRoute('/analytics')({
  component: AnalyticsPage,
})

function AnalyticsPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setProjects(getProjects())
    setMounted(true)
  }, [])

  if (user?.role === 'lgu_encoder') {
    return (
      <div className="p-6">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
          <p className="font-semibold text-amber-800">Analytics is available for DILG Monitors and Administrators.</p>
        </div>
      </div>
    )
  }

  // Stats
  const total = projects.length
  const totalCost = projects.reduce((a, p) => a + p.cost, 0)
  const avgPhysical = total ? Math.round(projects.reduce((a, p) => a + p.physicalProgress, 0) / total) : 0
  const avgFinancial = total ? Math.round(projects.reduce((a, p) => a + p.financialProgress, 0) / total) : 0

  // By status
  const statusCounts = {
    ongoing: projects.filter((p) => p.status === 'ongoing').length,
    completed: projects.filter((p) => p.status === 'completed').length,
    delayed: projects.filter((p) => p.status === 'delayed').length,
    suspended: projects.filter((p) => p.status === 'suspended').length,
  }

  // By fund source
  const fundGroups: Record<string, number> = {}
  projects.forEach((p) => {
    fundGroups[p.fundSource] = (fundGroups[p.fundSource] || 0) + 1
  })

  // By LGU
  const lguData = ILOCOS_NORTE_LGUS.map((lgu) => {
    const lguProjects = projects.filter((p) => p.lgu === lgu)
    return { lgu, count: lguProjects.length, totalCost: lguProjects.reduce((a, p) => a + p.cost, 0), avgPhysical: lguProjects.length ? Math.round(lguProjects.reduce((a, p) => a + p.physicalProgress, 0) / lguProjects.length) : 0 }
  }).filter((l) => l.count > 0)

  // Monthly progress simulation
  const months = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
  const physicalTrend = [35, 42, 50, 55, 58, avgPhysical]
  const financialTrend = [30, 37, 44, 49, 52, avgFinancial]

  // Chart data
  const statusData = {
    labels: ['Ongoing', 'Completed', 'Delayed', 'Suspended'],
    datasets: [{
      data: [statusCounts.ongoing, statusCounts.completed, statusCounts.delayed, statusCounts.suspended],
      backgroundColor: ['rgba(59, 130, 246, 0.85)', 'rgba(34, 197, 94, 0.85)', 'rgba(239, 68, 68, 0.85)', 'rgba(156, 163, 175, 0.85)'],
      borderWidth: 0,
    }],
  }

  const fundData = {
    labels: Object.keys(fundGroups),
    datasets: [{
      label: 'Projects',
      data: Object.values(fundGroups),
      backgroundColor: ['rgba(59,130,246,0.8)', 'rgba(16,185,129,0.8)', 'rgba(245,158,11,0.8)', 'rgba(139,92,246,0.8)', 'rgba(239,68,68,0.8)', 'rgba(6,182,212,0.8)', 'rgba(236,72,153,0.8)', 'rgba(30,64,175,0.8)'],
      borderRadius: 6,
    }],
  }

  const lguProgressData = {
    labels: lguData.map((l) => l.lgu.replace(' City', '').replace('Nueva ', 'N.')),
    datasets: [
      { label: 'Avg Physical %', data: lguData.map((l) => l.avgPhysical), backgroundColor: 'rgba(37,99,235,0.8)', borderRadius: 5 },
    ],
  }

  const trendData = {
    labels: months,
    datasets: [
      { label: 'Physical Progress', data: physicalTrend, borderColor: 'rgb(37,99,235)', backgroundColor: 'rgba(37,99,235,0.1)', fill: true, tension: 0.4, pointBackgroundColor: 'rgb(37,99,235)' },
      { label: 'Financial Progress', data: financialTrend, borderColor: 'rgb(16,185,129)', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.4, pointBackgroundColor: 'rgb(16,185,129)' },
    ],
  }

  const lguCostData = {
    labels: lguData.map((l) => l.lgu.replace(' City', '')),
    datasets: [{
      label: 'Total Project Cost (PHP M)',
      data: lguData.map((l) => +(l.totalCost / 1_000_000).toFixed(2)),
      backgroundColor: 'rgba(139,92,246,0.8)',
      borderRadius: 6,
    }],
  }

  const kpis = [
    { label: 'Total Projects', value: total, color: 'bg-blue-500' },
    { label: 'Total Project Cost', value: formatCurrency(totalCost), color: 'bg-purple-500' },
    { label: 'Avg Physical Progress', value: `${avgPhysical}%`, color: 'bg-green-500' },
    { label: 'Avg Financial Progress', value: `${avgFinancial}%`, color: 'bg-amber-500' },
  ]

  const chartOpts = { responsive: true, plugins: { legend: { labels: { font: { size: 11 } } } } }

  return (
    <div className="p-4 lg:p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Analytics Dashboard</h2>
        <p className="text-sm text-gray-500">Infrastructure investment and progress analytics for Ilocos Norte</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 text-center">
            <div className={`w-2 h-2 rounded-full ${k.color} mx-auto mb-2`} />
            <p className="text-2xl font-bold text-gray-900">{k.value}</p>
            <p className="text-xs text-gray-500 mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      {mounted && (
        <>
          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Projects by Status</h3>
              <Doughnut
                data={statusData}
                options={{ ...chartOpts, cutout: '60%', plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } }}
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { label: 'Ongoing', count: statusCounts.ongoing, color: 'bg-blue-500' },
                  { label: 'Completed', count: statusCounts.completed, color: 'bg-green-500' },
                  { label: 'Delayed', count: statusCounts.delayed, color: 'bg-red-500' },
                  { label: 'Suspended', count: statusCounts.suspended, color: 'bg-gray-400' },
                ].map((s) => (
                  <div key={s.label} className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-sm ${s.color} flex-shrink-0`} />
                    <span className="text-xs text-gray-600">{s.label}: <strong>{s.count}</strong></span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Projects by Fund Source</h3>
              <Bar
                data={fundData}
                options={{ ...chartOpts, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }}
              />
            </div>

            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Progress Trend (6 Months)</h3>
              <Line
                data={trendData}
                options={{ ...chartOpts, scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } } } }}
              />
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">LGU Average Physical Progress</h3>
              <Bar
                data={lguProgressData}
                options={{
                  ...chartOpts,
                  plugins: { legend: { display: false } },
                  scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } }, x: { ticks: { font: { size: 9 } } } },
                }}
              />
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">LGU Total Project Cost (PHP Millions)</h3>
              <Bar
                data={lguCostData}
                options={{
                  ...chartOpts,
                  plugins: { legend: { display: false } },
                  scales: { y: { beginAtZero: true, ticks: { callback: (v) => `₱${v}M` } }, x: { ticks: { font: { size: 9 } } } },
                }}
              />
            </div>
          </div>

          {/* Risk Assessment */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Risk Assessment Matrix</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600 uppercase">LGU</th>
                    <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600 uppercase">Projects</th>
                    <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600 uppercase">On Track</th>
                    <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600 uppercase">Monitoring</th>
                    <th className="text-center px-4 py-2 text-xs font-semibold text-gray-600 uppercase">Critical</th>
                    <th className="text-left px-4 py-2 text-xs font-semibold text-gray-600 uppercase">Risk Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {lguData.map((l) => {
                    const lguProjects = projects.filter((p) => p.lgu === l.lgu)
                    const onTrack = lguProjects.filter((p) => p.aiStatus === 'green').length
                    const monitoring = lguProjects.filter((p) => p.aiStatus === 'yellow').length
                    const critical = lguProjects.filter((p) => p.aiStatus === 'red').length
                    const riskPct = l.count > 0 ? ((critical * 2 + monitoring) / (l.count * 2)) * 100 : 0
                    const risk = riskPct >= 50 ? 'High' : riskPct >= 25 ? 'Medium' : 'Low'
                    return (
                      <tr key={l.lgu} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5 font-medium text-gray-900">{l.lgu}</td>
                        <td className="px-4 py-2.5 text-center text-gray-600">{l.count}</td>
                        <td className="px-4 py-2.5 text-center"><span className="text-green-700 font-semibold">{onTrack}</span></td>
                        <td className="px-4 py-2.5 text-center"><span className="text-yellow-700 font-semibold">{monitoring}</span></td>
                        <td className="px-4 py-2.5 text-center"><span className="text-red-700 font-semibold">{critical}</span></td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${risk === 'High' ? 'bg-red-100 text-red-800' : risk === 'Medium' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                            {risk}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
