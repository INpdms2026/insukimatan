import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { getProjects, formatDate, ILOCOS_NORTE_LGUS, getComplianceScore } from '@/lib/mockData'
import type { Project, ComplianceDocType } from '@/lib/types'
import { useAuth } from './__root'

export const Route = createFileRoute('/compliance')({
  component: CompliancePage,
})

const DOC_LABELS: Record<ComplianceDocType, string> = {
  program_of_works: 'Program of Works',
  project_brief: 'Project Brief',
  geo_photos: 'Geo-tagged Photos',
  financial_report: 'Financial Reports',
  completion_report: 'Completion Report',
}

const DOC_DESCRIPTIONS: Record<ComplianceDocType, string> = {
  program_of_works: 'Detailed work program including scope, timeline, and budget allocation',
  project_brief: 'Summary description of project objectives, components, and expected outputs',
  geo_photos: 'GPS-stamped photographs showing project location and implementation progress',
  financial_report: 'Statement of disbursements and liquidation reports',
  completion_report: 'Final acceptance and inspection report upon project completion',
}

function GaugeMeter({ score }: { score: number }) {
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#eab308' : '#ef4444'
  const angle = (score / 100) * 180 - 90
  return (
    <div className="relative flex flex-col items-center">
      <svg viewBox="0 0 200 110" className="w-40">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e5e7eb" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * 251.2} 251.2`}
        />
        <line
          x1="100"
          y1="100"
          x2={100 + 55 * Math.cos(((angle - 90) * Math.PI) / 180)}
          y2={100 + 55 * Math.sin(((angle - 90) * Math.PI) / 180)}
          stroke="#374151"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="100" cy="100" r="6" fill="#374151" />
      </svg>
      <div className="text-center -mt-4">
        <p className="text-3xl font-bold" style={{ color }}>{score}%</p>
        <p className="text-xs text-gray-500 mt-0.5">
          {score >= 80 ? 'Compliant' : score >= 60 ? 'Partially Compliant' : 'Non-Compliant'}
        </p>
      </div>
    </div>
  )
}

function CompliancePage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [lguFilter, setLguFilter] = useState(user?.role === 'lgu_encoder' ? user.lgu ?? '' : '')
  const [expanded, setExpanded] = useState<string[]>([])

  useEffect(() => {
    const all = getProjects()
    setProjects(user?.role === 'lgu_encoder' ? all.filter((p) => p.lgu === user.lgu) : all)
  }, [user])

  const filtered = lguFilter ? projects.filter((p) => p.lgu === lguFilter) : projects

  const overallScore = filtered.length
    ? Math.round(filtered.reduce((a, p) => a + getComplianceScore(p.complianceDocs), 0) / filtered.length)
    : 0

  // Aggregate by doc type
  const docTypeSummary = (['program_of_works', 'project_brief', 'geo_photos', 'financial_report', 'completion_report'] as ComplianceDocType[]).map((type) => {
    const total = filtered.length
    const uploaded = filtered.filter((p) => p.complianceDocs.find((d) => d.type === type)?.uploaded).length
    return { type, label: DOC_LABELS[type], uploaded, total, pct: total ? Math.round((uploaded / total) * 100) : 0 }
  })

  // LGU summary
  const lguSummary = ILOCOS_NORTE_LGUS.map((lgu) => {
    const lguProjects = projects.filter((p) => p.lgu === lgu)
    if (!lguProjects.length) return null
    const score = Math.round(lguProjects.reduce((a, p) => a + getComplianceScore(p.complianceDocs), 0) / lguProjects.length)
    const missing = lguProjects.reduce((a, p) => a + p.complianceDocs.filter((d) => !d.uploaded).length, 0)
    return { lgu, projects: lguProjects.length, score, missing }
  }).filter(Boolean) as { lgu: string; projects: number; score: number; missing: number }[]

  lguSummary.sort((a, b) => b.score - a.score)

  function toggleExpand(id: string) {
    setExpanded((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Compliance Monitoring</h2>
          <p className="text-sm text-gray-500">Document submission tracking for all infrastructure projects</p>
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
      </div>

      {/* Overall Score + Doc Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col items-center">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">
            {lguFilter ? `${lguFilter} Compliance` : 'Overall Compliance'}
          </h3>
          <GaugeMeter score={overallScore} />
          <div className="mt-3 text-center">
            <p className="text-xs text-gray-500">{filtered.length} project(s) analyzed</p>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Document Submission Rate</h3>
          <div className="space-y-4">
            {docTypeSummary.map((doc) => (
              <div key={doc.type}>
                <div className="flex justify-between items-center mb-1.5">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{doc.label}</p>
                    <p className="text-xs text-gray-400">{DOC_DESCRIPTIONS[doc.type]}</p>
                  </div>
                  <span className={`text-sm font-bold ml-3 ${doc.pct >= 80 ? 'text-green-600' : doc.pct >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {doc.uploaded}/{doc.total}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${doc.pct >= 80 ? 'bg-green-500' : doc.pct >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                      style={{ width: `${doc.pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium w-10 text-right text-gray-600">{doc.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* LGU Summary (admin/monitor only) */}
      {user?.role !== 'lgu_encoder' && !lguFilter && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">LGU Compliance Summary</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Rank</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">LGU</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Projects</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase min-w-[200px]">Compliance Score</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Missing Docs</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lguSummary.map((row, i) => (
                  <tr key={row.lgu} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${i < 3 ? 'bg-blue-800 text-white' : 'bg-gray-100 text-gray-600'}`}>{i + 1}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{row.lgu}</td>
                    <td className="px-4 py-3 text-center text-gray-600">{row.projects}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${row.score >= 80 ? 'bg-green-500' : row.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${row.score}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium w-10 text-right">{row.score}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {row.missing > 0 ? (
                        <span className="inline-flex items-center gap-1 text-red-600 text-xs font-medium">
                          <XCircle className="w-3.5 h-3.5" /> {row.missing}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-green-600 text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> None
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${row.score >= 80 ? 'bg-green-100 text-green-800' : row.score >= 60 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                        {row.score >= 80 ? 'Compliant' : row.score >= 60 ? 'Partial' : 'Non-Compliant'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Per-Project Checklist */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
          <h3 className="text-sm font-semibold text-gray-900">Per-Project Compliance Checklist</h3>
          <span className="text-xs text-gray-500">{filtered.length} projects</span>
        </div>
        <div className="divide-y divide-gray-50">
          {filtered.map((p) => {
            const score = getComplianceScore(p.complianceDocs)
            const isExpanded = expanded.includes(p.id)
            const missing = p.complianceDocs.filter((d) => !d.uploaded)
            return (
              <div key={p.id}>
                <button
                  onClick={() => toggleExpand(p.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 text-left transition-colors"
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${score >= 80 ? 'bg-green-100 text-green-700' : score >= 60 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                    {score}%
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                    <p className="text-xs text-gray-500">{p.lgu} · {p.id}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {missing.length > 0 ? (
                      <span className="flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-1 rounded-full">
                        <AlertCircle className="w-3.5 h-3.5" /> {missing.length} missing
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                      </span>
                    )}
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </div>
                </button>
                {isExpanded && (
                  <div className="px-5 pb-4 bg-gray-50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {p.complianceDocs.map((doc) => (
                        <div
                          key={doc.type}
                          className={`flex items-start gap-3 p-3 rounded-lg border ${doc.uploaded ? 'bg-white border-green-200' : 'bg-red-50 border-red-200'}`}
                        >
                          {doc.uploaded ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className={`text-xs font-semibold ${doc.uploaded ? 'text-green-800' : 'text-red-800'}`}>{doc.label}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {doc.uploaded ? `Uploaded: ${formatDate(doc.uploadDate ?? '')}` : 'Not yet submitted'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {missing.length > 0 && (
                      <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <p className="text-xs font-semibold text-amber-800 mb-1">Missing Documents:</p>
                        <ul className="list-disc list-inside">
                          {missing.map((d) => (
                            <li key={d.type} className="text-xs text-amber-700">{d.label}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
