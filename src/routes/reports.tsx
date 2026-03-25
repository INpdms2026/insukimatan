import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import { FileText, Download, Printer, Eye } from 'lucide-react'
import { getProjects, formatCurrency, formatDate, getComplianceScore, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { Project } from '@/lib/types'
import { useAuth } from './__root'

export const Route = createFileRoute('/reports')({
  component: ReportsPage,
})

function ReportsPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [lguFilter, setLguFilter] = useState(user?.role === 'lgu_encoder' ? user.lgu ?? '' : '')
  const [generating, setGenerating] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const all = getProjects()
    setProjects(user?.role === 'lgu_encoder' ? all.filter((p) => p.lgu === user.lgu) : all)
  }, [user])

  const filtered = lguFilter ? projects.filter((p) => p.lgu === lguFilter) : projects

  async function generatePDF(project: Project) {
    setGenerating(true)
    try {
      const { jsPDF } = await import('jspdf')
      // @ts-ignore – jspdf-autotable adds autoTable to jsPDF prototype
      await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const pageW = doc.internal.pageSize.getWidth()
      const pageH = doc.internal.pageSize.getHeight()
      const margin = 20
      let y = margin

      // Header bar
      doc.setFillColor(30, 64, 175) // blue-800
      doc.rect(0, 0, pageW, 28, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('SUKIMATAN AI – PROJECT MONITORING REPORT', pageW / 2, 11, { align: 'center' })
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text('Department of the Interior and Local Government – Ilocos Norte', pageW / 2, 18, { align: 'center' })
      doc.text(`Generated: ${new Date().toLocaleDateString('en-PH', { dateStyle: 'long' })}`, pageW / 2, 24, { align: 'center' })
      y = 38

      // Project title
      doc.setTextColor(30, 64, 175)
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text(project.name, margin, y)
      y += 7
      doc.setDrawColor(30, 64, 175)
      doc.setLineWidth(0.5)
      doc.line(margin, y, pageW - margin, y)
      y += 7

      // Basic info table
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'bold')
      doc.text('PROJECT DETAILS', margin, y)
      y += 5

      const details = [
        ['Project ID', project.id, 'LGU', project.lgu],
        ['Barangay', project.barangay, 'Fund Source', project.fundSource],
        ['Project Cost', formatCurrency(project.cost), 'Contractor', project.contractor],
        ['Start Date', formatDate(project.startDate), 'Target Completion', formatDate(project.targetCompletion)],
        ['Status', project.status.toUpperCase(), 'Last Updated', formatDate(project.lastUpdate)],
      ]

      ;(doc as any).autoTable({
        startY: y,
        body: details,
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: 'bold', fillColor: [241, 245, 249] }, 2: { fontStyle: 'bold', fillColor: [241, 245, 249] } },
        margin: { left: margin, right: margin },
      })
      y = (doc as any).lastAutoTable.finalY + 8

      // Progress Section
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.text('PROGRESS STATUS', margin, y)
      y += 5

      const complianceScore = getComplianceScore(project.complianceDocs)

      ;(doc as any).autoTable({
        startY: y,
        head: [['Metric', 'Value', 'Interpretation']],
        body: [
          ['Physical Progress', `${project.physicalProgress}%`, project.physicalProgress >= 75 ? 'Good' : project.physicalProgress >= 50 ? 'Fair' : 'Poor'],
          ['Financial Progress', `${project.financialProgress}%`, project.financialProgress >= 75 ? 'Good' : project.financialProgress >= 50 ? 'Fair' : 'Poor'],
          ['Compliance Score', `${complianceScore}%`, complianceScore >= 80 ? 'Compliant' : complianceScore >= 60 ? 'Partial' : 'Non-Compliant'],
        ],
        theme: 'striped',
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        margin: { left: margin, right: margin },
      })
      y = (doc as any).lastAutoTable.finalY + 8

      // AI Status
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.text('AI MONITORING ENGINE ASSESSMENT', margin, y)
      y += 5

      const aiColor = project.aiStatus === 'green' ? [34, 197, 94] : project.aiStatus === 'yellow' ? [234, 179, 8] : [239, 68, 68]
      const aiLabel = project.aiStatus === 'green' ? 'ON TRACK' : project.aiStatus === 'yellow' ? 'NEEDS MONITORING' : 'CRITICAL'
      doc.setFillColor(aiColor[0], aiColor[1], aiColor[2])
      doc.roundedRect(margin, y, 40, 10, 2, 2, 'F')
      doc.setTextColor(255)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.text(aiLabel, margin + 20, y + 6.5, { align: 'center' })
      doc.setTextColor(0)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(project.aiRemarks, margin + 45, y + 6.5)
      y += 18

      // Compliance checklist
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(0)
      doc.text('COMPLIANCE DOCUMENT CHECKLIST', margin, y)
      y += 5

      ;(doc as any).autoTable({
        startY: y,
        head: [['Document', 'Status', 'Upload Date']],
        body: project.complianceDocs.map((d) => [
          d.label,
          d.uploaded ? '✓ Submitted' : '✗ Not Submitted',
          d.uploadDate ? formatDate(d.uploadDate) : '—',
        ]),
        theme: 'grid',
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        bodyStyles: {},
        didParseCell: (data: any) => {
          if (data.column.index === 1) {
            data.cell.styles.textColor = data.cell.raw?.includes('✓') ? [22, 163, 74] : [220, 38, 38]
            data.cell.styles.fontStyle = 'bold'
          }
        },
        margin: { left: margin, right: margin },
      })
      y = (doc as any).lastAutoTable.finalY + 8

      // Remarks / Risk
      if (project.remarks) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.text('REMARKS', margin, y)
        y += 5
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        const lines = doc.splitTextToSize(project.remarks, pageW - margin * 2)
        doc.text(lines, margin, y)
        y += lines.length * 5 + 5
      }

      // Recent updates
      if (project.updates.length > 0) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.text('RECENT UPDATES', margin, y)
        y += 5
        ;(doc as any).autoTable({
          startY: y,
          head: [['Date', 'Physical %', 'Financial %', 'Issues', 'Actions', 'Submitted By']],
          body: project.updates.slice(0, 5).map((u) => [
            formatDate(u.date),
            `${u.physicalProgress}%`,
            `${u.financialProgress}%`,
            u.issues || '—',
            u.actions || '—',
            u.submittedBy,
          ]),
          theme: 'striped',
          headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8, fontStyle: 'bold' },
          styles: { fontSize: 8, cellPadding: 2 },
          margin: { left: margin, right: margin },
        })
        y = (doc as any).lastAutoTable.finalY + 8
      }

      // Signature placeholder
      if (y > pageH - 60) { doc.addPage(); y = margin }
      y = pageH - 55
      doc.setDrawColor(180)
      doc.setLineWidth(0.3)
      doc.line(margin, y + 15, margin + 70, y + 15)
      doc.line(pageW / 2 - 10, y + 15, pageW / 2 + 60, y + 15)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100)
      doc.text('LGU Authorized Representative', margin, y + 20)
      doc.text('Date', margin, y + 25)
      doc.text('DILG Ilocos Norte Monitoring Officer', pageW / 2 - 10, y + 20)
      doc.text('Date', pageW / 2 - 10, y + 25)

      // Footer
      doc.setFillColor(30, 64, 175)
      doc.rect(0, pageH - 12, pageW, 12, 'F')
      doc.setTextColor(255)
      doc.setFontSize(8)
      doc.text('DILG Ilocos Norte | SUKIMATAN AI v1.0 | Confidential Government Document', pageW / 2, pageH - 5, { align: 'center' })

      doc.save(`${project.id}-monitoring-report.pdf`)
    } catch (err) {
      console.error(err)
      alert('Failed to generate PDF. Please try again.')
    } finally {
      setGenerating(false)
    }
  }

  async function generateLGUReport(type: 'status' | 'compliance' | 'monthly') {
    setGenerating(true)
    try {
      const { jsPDF } = await import('jspdf')
      // @ts-ignore
      await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const pageW = doc.internal.pageSize.getWidth()
      const margin = 15

      // Header
      doc.setFillColor(30, 64, 175)
      doc.rect(0, 0, pageW, 25, 'F')
      doc.setTextColor(255)
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      const titles = { status: 'PROJECT STATUS REPORT', compliance: 'COMPLIANCE MONITORING REPORT', monthly: 'MONTHLY PROGRESS REPORT' }
      doc.text(`SUKIMATAN AI – ${titles[type]}`, pageW / 2, 10, { align: 'center' })
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(`DILG Ilocos Norte | ${lguFilter || 'All LGUs'} | Generated: ${new Date().toLocaleDateString('en-PH', { dateStyle: 'long' })}`, pageW / 2, 18, { align: 'center' })

      const body = filtered.map((p) => {
        if (type === 'status') {
          return [p.id, p.name, p.lgu, p.barangay, p.fundSource, formatCurrency(p.cost), formatDate(p.targetCompletion), `${p.physicalProgress}%`, `${p.financialProgress}%`, p.status.toUpperCase(), p.aiStatus.toUpperCase()]
        } else if (type === 'compliance') {
          const score = getComplianceScore(p.complianceDocs)
          const missing = p.complianceDocs.filter((d) => !d.uploaded).map((d) => d.label).join(', ')
          return [p.id, p.name, p.lgu, `${score}%`, score >= 80 ? 'Compliant' : score >= 60 ? 'Partial' : 'Non-Compliant', missing || 'None']
        } else {
          return [p.id, p.name, p.lgu, `${p.physicalProgress}%`, `${p.financialProgress}%`, formatDate(p.lastUpdate), p.aiRemarks.slice(0, 60)]
        }
      })

      const heads: Record<string, string[]> = {
        status: ['ID', 'Project Name', 'LGU', 'Barangay', 'Fund', 'Cost', 'Target', 'Physical', 'Financial', 'Status', 'AI'],
        compliance: ['ID', 'Project Name', 'LGU', 'Score', 'Rating', 'Missing Documents'],
        monthly: ['ID', 'Project Name', 'LGU', 'Physical %', 'Financial %', 'Last Update', 'AI Remarks'],
      }

      ;(doc as any).autoTable({
        startY: 30,
        head: [heads[type]],
        body,
        theme: 'striped',
        headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        styles: { fontSize: 7.5, cellPadding: 2 },
        margin: { left: margin, right: margin },
      })

      // Footer
      const pageH = doc.internal.pageSize.getHeight()
      doc.setFillColor(30, 64, 175)
      doc.rect(0, pageH - 10, pageW, 10, 'F')
      doc.setTextColor(255)
      doc.setFontSize(7)
      doc.text('DILG Ilocos Norte | SUKIMATAN AI v1.0 | Confidential Government Document', pageW / 2, pageH - 3, { align: 'center' })

      doc.save(`dilg-ilocos-norte-${type}-report.pdf`)
    } catch (err) {
      console.error(err)
      alert('Failed to generate report.')
    } finally {
      setGenerating(false)
    }
  }

  function printReport() {
    if (printRef.current) {
      const content = printRef.current.innerHTML
      const w = window.open('', '_blank')
      if (w) {
        w.document.write(`
          <html><head><title>SUKIMATAN AI Report</title>
          <style>
            body { font-family: Arial, sans-serif; font-size: 11px; margin: 20px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
            th { background: #1e40af; color: white; padding: 6px 8px; text-align: left; font-size: 10px; }
            td { padding: 5px 8px; border-bottom: 1px solid #e5e7eb; }
            tr:nth-child(even) td { background: #f9fafb; }
            h1 { color: #1e40af; font-size: 16px; }
            h2 { color: #1e40af; font-size: 13px; border-bottom: 2px solid #1e40af; padding-bottom: 4px; }
            .header { background: #1e40af; color: white; padding: 15px 20px; text-align: center; margin: -20px -20px 20px; }
            .footer { background: #1e40af; color: white; text-align: center; padding: 8px; font-size: 10px; margin-top: 30px; }
          </style></head>
          <body>${content}</body></html>
        `)
        w.document.close()
        w.print()
      }
    }
  }

  return (
    <div className="p-4 lg:p-6 space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Reports & PDF Generator</h2>
          <p className="text-sm text-gray-500">Generate and download project monitoring reports</p>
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

      {/* LGU Export Buttons */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Batch Report Export</h3>
        <div className="flex flex-wrap gap-3">
          {[
            { type: 'status' as const, label: 'Project Status PDF', desc: 'All project details and current status' },
            { type: 'compliance' as const, label: 'Compliance PDF', desc: 'Document submission compliance report' },
            { type: 'monthly' as const, label: 'Monthly Progress PDF', desc: 'Monthly physical and financial progress' },
          ].map(({ type, label, desc }) => (
            <button
              key={type}
              onClick={() => generateLGUReport(type)}
              disabled={generating}
              className="flex items-start gap-3 p-4 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-xl disabled:opacity-60 disabled:cursor-not-allowed transition-colors text-left"
            >
              <FileText className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-blue-800">{label}</p>
                <p className="text-xs text-blue-600 mt-0.5">{desc}</p>
              </div>
              <Download className="w-4 h-4 text-blue-500 flex-shrink-0 self-center ml-4" />
            </button>
          ))}
          <button
            onClick={printReport}
            className="flex items-center gap-2 p-4 border border-gray-200 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <Printer className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Print Report</span>
          </button>
        </div>
      </div>

      {/* Individual Project Reports */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">Individual Project Reports</h3>
          <span className="text-xs text-gray-500">{filtered.length} projects</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Project</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">LGU</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Physical</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Financial</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Compliance</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">AI Status</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((p) => {
                const compScore = getComplianceScore(p.complianceDocs)
                const aiCfg = { green: { cls: 'bg-green-100 text-green-800', label: 'On Track' }, yellow: { cls: 'bg-yellow-100 text-yellow-800', label: 'Monitor' }, red: { cls: 'bg-red-100 text-red-800', label: 'Critical' } }[p.aiStatus]
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 text-xs">{p.name}</p>
                      <p className="text-xs text-gray-400 font-mono">{p.id}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{p.lgu}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-bold ${p.physicalProgress >= 75 ? 'text-green-600' : p.physicalProgress >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>{p.physicalProgress}%</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs font-bold text-blue-700">{p.financialProgress}%</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-bold ${compScore >= 80 ? 'text-green-600' : compScore >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>{compScore}%</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${aiCfg.cls}`}>{aiCfg.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => { setSelectedProject(p); setPreviewOpen(true) }}
                          className="p-1.5 hover:bg-blue-50 text-blue-600 rounded transition-colors"
                          title="Preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => generatePDF(p)}
                          disabled={generating}
                          className="p-1.5 hover:bg-green-50 text-green-600 rounded transition-colors disabled:opacity-50"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { setSelectedProject(p); setTimeout(printReport, 100) }}
                          className="p-1.5 hover:bg-gray-100 text-gray-600 rounded transition-colors"
                          title="Print"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hidden print-friendly content */}
      <div className="hidden">
        <div ref={printRef}>
          <div className="header">
            <h1>SUKIMATAN AI – PROJECT MONITORING REPORT</h1>
            <p>Department of the Interior and Local Government – Ilocos Norte</p>
            <p>Generated: {new Date().toLocaleDateString('en-PH', { dateStyle: 'long' })}</p>
          </div>
          {selectedProject ? (
            <div>
              <h2>{selectedProject.name}</h2>
              <table>
                <tbody>
                  <tr><td><strong>Project ID</strong></td><td>{selectedProject.id}</td><td><strong>LGU</strong></td><td>{selectedProject.lgu}</td></tr>
                  <tr><td><strong>Fund Source</strong></td><td>{selectedProject.fundSource}</td><td><strong>Cost</strong></td><td>{formatCurrency(selectedProject.cost)}</td></tr>
                  <tr><td><strong>Physical Progress</strong></td><td>{selectedProject.physicalProgress}%</td><td><strong>Financial Progress</strong></td><td>{selectedProject.financialProgress}%</td></tr>
                  <tr><td><strong>AI Status</strong></td><td>{selectedProject.aiStatus.toUpperCase()}</td><td><strong>Last Updated</strong></td><td>{formatDate(selectedProject.lastUpdate)}</td></tr>
                  <tr><td><strong>AI Remarks</strong></td><td colSpan={3}>{selectedProject.aiRemarks}</td></tr>
                </tbody>
              </table>
              <h2>Compliance Checklist</h2>
              <table>
                <thead><tr><th>Document</th><th>Status</th><th>Upload Date</th></tr></thead>
                <tbody>
                  {selectedProject.complianceDocs.map((d) => (
                    <tr key={d.type}><td>{d.label}</td><td>{d.uploaded ? '✓ Submitted' : '✗ Missing'}</td><td>{d.uploadDate ? formatDate(d.uploadDate) : '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div>
              <h2>All Projects – {lguFilter || 'Ilocos Norte'}</h2>
              <table>
                <thead>
                  <tr><th>ID</th><th>Project Name</th><th>LGU</th><th>Physical %</th><th>Financial %</th><th>Compliance</th><th>AI Status</th></tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id}>
                      <td>{p.id}</td>
                      <td>{p.name}</td>
                      <td>{p.lgu}</td>
                      <td>{p.physicalProgress}%</td>
                      <td>{p.financialProgress}%</td>
                      <td>{getComplianceScore(p.complianceDocs)}%</td>
                      <td>{p.aiStatus.toUpperCase()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="footer">DILG Ilocos Norte | SUKIMATAN AI v1.0 | Confidential Government Document</div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewOpen && selectedProject && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setPreviewOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="bg-blue-800 text-white px-6 py-4 rounded-t-2xl flex justify-between">
              <div>
                <p className="text-xs text-blue-200">Report Preview</p>
                <h3 className="font-bold">{selectedProject.name}</h3>
              </div>
              <button onClick={() => setPreviewOpen(false)} className="text-blue-200 hover:text-white text-2xl">×</button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Project ID', selectedProject.id], ['LGU', selectedProject.lgu],
                  ['Fund Source', selectedProject.fundSource], ['Project Cost', formatCurrency(selectedProject.cost)],
                  ['Contractor', selectedProject.contractor], ['Target Completion', formatDate(selectedProject.targetCompletion)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">{k}</p>
                    <p className="font-semibold text-gray-900">{v}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Physical', value: `${selectedProject.physicalProgress}%`, color: 'text-blue-700' },
                  { label: 'Financial', value: `${selectedProject.financialProgress}%`, color: 'text-green-700' },
                  { label: 'Compliance', value: `${getComplianceScore(selectedProject.complianceDocs)}%`, color: 'text-purple-700' },
                ].map((m) => (
                  <div key={m.label} className="bg-gray-50 rounded-lg p-3 text-center">
                    <p className={`text-2xl font-bold ${m.color}`}>{m.value}</p>
                    <p className="text-xs text-gray-500">{m.label}</p>
                  </div>
                ))}
              </div>
              <div className={`rounded-lg p-3 border ${selectedProject.aiStatus === 'green' ? 'bg-green-50 border-green-200' : selectedProject.aiStatus === 'yellow' ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200'}`}>
                <p className="text-xs font-semibold mb-1">AI Assessment</p>
                <p className="text-sm">{selectedProject.aiRemarks}</p>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => generatePDF(selectedProject)}
                  disabled={generating}
                  className="flex items-center gap-2 bg-blue-800 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-60"
                >
                  <Download className="w-4 h-4" /> {generating ? 'Generating...' : 'Download PDF'}
                </button>
                <button
                  onClick={printReport}
                  className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium"
                >
                  <Printer className="w-4 h-4" /> Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
