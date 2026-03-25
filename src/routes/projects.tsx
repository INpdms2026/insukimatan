import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { Search, Filter, Eye, Edit, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react'
import { getProjects, formatCurrency, formatDate, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { Project, ProjectStatus } from '@/lib/types'
import { useAuth } from './__root'

export const Route = createFileRoute('/projects')({
  component: ProjectsPage,
})

function ProgressBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.min(100, (value / max) * 100)
  const color = pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-gray-200 rounded-full h-1.5 min-w-[50px]">
        <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-medium text-gray-700 w-8 text-right">{value}%</span>
    </div>
  )
}

const STATUS_CFG: Record<ProjectStatus, { label: string; cls: string }> = {
  ongoing: { label: 'Ongoing', cls: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Completed', cls: 'bg-green-100 text-green-800' },
  delayed: { label: 'Delayed', cls: 'bg-red-100 text-red-800' },
  suspended: { label: 'Suspended', cls: 'bg-gray-100 text-gray-800' },
}

const AI_CFG = {
  green: { label: 'On Track', cls: 'bg-green-100 text-green-800', dot: 'bg-green-500' },
  yellow: { label: 'Monitor', cls: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500' },
  red: { label: 'Critical', cls: 'bg-red-100 text-red-800', dot: 'bg-red-500' },
}

function ProjectsPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [search, setSearch] = useState('')
  const [lguFilter, setLguFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [aiFilter, setAiFilter] = useState('')
  const [sortField, setSortField] = useState<keyof Project | ''>('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Project | null>(null)

  useEffect(() => {
    setProjects(getProjects())
  }, [])

  const canEdit = user?.role === 'admin' || user?.role === 'lgu_encoder'

  let visible = projects
  if (user?.role === 'lgu_encoder') visible = visible.filter((p) => p.lgu === user.lgu)
  if (lguFilter) visible = visible.filter((p) => p.lgu === lguFilter)
  if (statusFilter) visible = visible.filter((p) => p.status === statusFilter)
  if (aiFilter) visible = visible.filter((p) => p.aiStatus === aiFilter)
  if (search) {
    const q = search.toLowerCase()
    visible = visible.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.lgu.toLowerCase().includes(q) ||
        p.contractor.toLowerCase().includes(q),
    )
  }

  if (sortField) {
    visible = [...visible].sort((a, b) => {
      const av = a[sortField]
      const bv = b[sortField]
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
      return sortDir === 'asc' ? cmp : -cmp
    })
  }

  function toggleSort(field: keyof Project) {
    if (sortField === field) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDir('asc') }
  }

  function SortIcon({ field }: { field: keyof Project }) {
    if (sortField !== field) return <ChevronUp className="w-3 h-3 text-gray-300" />
    return sortDir === 'asc' ? <ChevronUp className="w-3 h-3 text-blue-600" /> : <ChevronDown className="w-3 h-3 text-blue-600" />
  }

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Project Monitoring</h2>
          <p className="text-sm text-gray-500">{visible.length} projects found</p>
        </div>
        {canEdit && (
          <Link to="/project-update" className="bg-blue-800 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg flex items-center gap-2 transition-colors">
            <Edit className="w-4 h-4" /> Submit Update
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search project name, ID, contractor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {user?.role !== 'lgu_encoder' && (
            <select
              value={lguFilter}
              onChange={(e) => setLguFilter(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All LGUs</option>
              {ILOCOS_NORTE_LGUS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Status</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
            <option value="delayed">Delayed</option>
            <option value="suspended">Suspended</option>
          </select>
          <select
            value={aiFilter}
            onChange={(e) => setAiFilter(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All AI Status</option>
            <option value="green">On Track</option>
            <option value="yellow">Needs Monitoring</option>
            <option value="red">Critical</option>
          </select>
          {(search || lguFilter || statusFilter || aiFilter) && (
            <button
              onClick={() => { setSearch(''); setLguFilter(''); setStatusFilter(''); setAiFilter('') }}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 px-3 py-2 border border-gray-200 rounded-lg"
            >
              <Filter className="w-4 h-4" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1200px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {[
                  { label: 'Project ID', field: 'id' as keyof Project },
                  { label: 'Project Name', field: 'name' as keyof Project },
                  { label: 'LGU', field: 'lgu' as keyof Project },
                  { label: 'Barangay', field: 'barangay' as keyof Project },
                  { label: 'Fund Source', field: 'fundSource' as keyof Project },
                  { label: 'Project Cost', field: 'cost' as keyof Project },
                  { label: 'Contractor', field: 'contractor' as keyof Project },
                  { label: 'Target Completion', field: 'targetCompletion' as keyof Project },
                  { label: 'Physical %', field: 'physicalProgress' as keyof Project },
                  { label: 'Financial %', field: 'financialProgress' as keyof Project },
                  { label: 'Status', field: 'status' as keyof Project },
                  { label: 'AI Status', field: 'aiStatus' as keyof Project },
                  { label: 'Last Update', field: 'lastUpdate' as keyof Project },
                ].map(({ label, field }) => (
                  <th
                    key={field}
                    onClick={() => toggleSort(field)}
                    className="text-left px-3 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide cursor-pointer hover:text-gray-900 whitespace-nowrap"
                  >
                    <span className="flex items-center gap-1">
                      {label} <SortIcon field={field} />
                    </span>
                  </th>
                ))}
                <th className="px-3 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-12 text-gray-400">No projects found.</td>
                </tr>
              ) : (
                visible.map((p) => {
                  const sc = STATUS_CFG[p.status]
                  const ac = AI_CFG[p.aiStatus]
                  return (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-3 text-xs font-mono text-blue-700 font-semibold whitespace-nowrap">{p.id}</td>
                      <td className="px-3 py-3 max-w-[200px]">
                        <p className="font-medium text-gray-900 line-clamp-2 text-xs leading-tight">{p.name}</p>
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap text-gray-700">{p.lgu}</td>
                      <td className="px-3 py-3 text-xs text-gray-600 whitespace-nowrap">{p.barangay}</td>
                      <td className="px-3 py-3">
                        <span className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded font-medium">{p.fundSource}</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-700 whitespace-nowrap">{formatCurrency(p.cost)}</td>
                      <td className="px-3 py-3 text-xs text-gray-600 max-w-[130px] truncate">{p.contractor}</td>
                      <td className="px-3 py-3 text-xs text-gray-600 whitespace-nowrap">{formatDate(p.targetCompletion)}</td>
                      <td className="px-3 py-3 min-w-[100px]">
                        <ProgressBar value={p.physicalProgress} />
                      </td>
                      <td className="px-3 py-3 min-w-[100px]">
                        <ProgressBar value={p.financialProgress} />
                      </td>
                      <td className="px-3 py-3">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sc.cls}`}>{sc.label}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${ac.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${ac.dot}`} />
                          {ac.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">{formatDate(p.lastUpdate)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setSelected(p)}
                            className="p-1.5 hover:bg-blue-50 text-blue-600 rounded transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEdit && (
                            <Link
                              to="/project-update"
                              search={{ projectId: p.id } as any}
                              className="p-1.5 hover:bg-green-50 text-green-600 rounded transition-colors"
                              title="Update Project"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Project Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="bg-blue-800 text-white px-6 py-4 rounded-t-2xl flex justify-between items-start">
              <div>
                <p className="text-xs text-blue-200 font-mono">{selected.id}</p>
                <h3 className="font-bold text-lg leading-tight mt-1">{selected.name}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="text-blue-200 hover:text-white text-2xl leading-none ml-4">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  ['LGU', selected.lgu],
                  ['Barangay', selected.barangay],
                  ['Fund Source', selected.fundSource],
                  ['Project Cost', formatCurrency(selected.cost)],
                  ['Contractor', selected.contractor],
                  ['Start Date', formatDate(selected.startDate)],
                  ['Target Completion', formatDate(selected.targetCompletion)],
                  ['Status', STATUS_CFG[selected.status].label],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-xs text-gray-500 font-medium">{k}</p>
                    <p className="text-gray-900 font-semibold">{v}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium mb-2">Physical Progress</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-200 rounded-full h-3">
                    <div className={`h-3 rounded-full ${selected.physicalProgress >= 75 ? 'bg-green-500' : selected.physicalProgress >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${selected.physicalProgress}%` }} />
                  </div>
                  <span className="font-bold text-gray-900">{selected.physicalProgress}%</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium mb-2">Financial Progress</p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-200 rounded-full h-3">
                    <div className="h-3 rounded-full bg-blue-500" style={{ width: `${selected.financialProgress}%` }} />
                  </div>
                  <span className="font-bold text-gray-900">{selected.financialProgress}%</span>
                </div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${AI_CFG[selected.aiStatus].cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${AI_CFG[selected.aiStatus].dot}`} />
                    AI: {AI_CFG[selected.aiStatus].label}
                  </span>
                </div>
                <p className="text-sm text-gray-700">{selected.aiRemarks}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">Remarks</p>
                <p className="text-sm text-gray-700 mt-1">{selected.remarks || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium mb-2">Compliance Documents</p>
                <div className="grid grid-cols-2 gap-2">
                  {selected.complianceDocs.map((doc) => (
                    <div key={doc.type} className={`flex items-center gap-2 text-xs p-2 rounded-lg ${doc.uploaded ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
                      <span>{doc.uploaded ? '✓' : '✗'}</span>
                      <span>{doc.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              {selected.updates.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 font-medium mb-2">Recent Updates</p>
                  {selected.updates.slice(0, 3).map((u) => (
                    <div key={u.id} className="border border-gray-100 rounded-lg p-3 mb-2">
                      <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>{formatDate(u.date)}</span>
                        <span>by {u.submittedBy}</span>
                      </div>
                      <p className="text-xs font-medium text-gray-900">Physical: {u.physicalProgress}% | Financial: {u.financialProgress}%</p>
                      {u.issues && <p className="text-xs text-gray-600 mt-1"><span className="font-medium">Issues:</span> {u.issues}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
