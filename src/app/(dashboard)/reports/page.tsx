"use client";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { reportsApi, ReportKpi, ReportResult, ReportTypeMeta } from "@/lib/api";
import { formatNumber, formatCurrency, cn } from "@/lib/utils";
import {
  FileText, Download, FileSpreadsheet, Calendar,
  BarChart3, Users, Layers, Target, TrendingUp, CheckCircle2,
  ClipboardList, UserCheck, Wallet, Loader2,
} from "lucide-react";

const ICONS: Record<string, any> = {
  mpr: BarChart3,
  qpr: TrendingUp,
  annual: Target,
  logframe: ClipboardList,
  outreach: UserCheck,
  awpb_financial: Wallet,
  component_progress: Layers,
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const QUARTERS = ["Q1 (Apr–Jun)", "Q2 (Jul–Sep)", "Q3 (Oct–Dec)", "Q4 (Jan–Mar)"];
const YEARS = [2024, 2025, 2026, 2027];

function kpiDisplay(kpi: ReportKpi): string {
  if (kpi.format === "currency") return formatCurrency(Number(kpi.value) || 0);
  if (kpi.format === "percent") return `${kpi.value}%`;
  if (kpi.format === "number") return formatNumber(Number(kpi.value) || 0);
  return String(kpi.value);
}

function cellDisplay(column: string, value: string | number | boolean | null): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (column.includes("₹")) return formatCurrency(value);
    if (column.includes("%")) return `${value}%`;
    return formatNumber(value);
  }
  return String(value);
}

export default function ReportsPage() {
  const { data: types = [] } = useQuery({ queryKey: ["report-types"], queryFn: reportsApi.types });
  const [selectedType, setSelectedType] = useState<string>("");
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [quarter, setQuarter] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [generatingExcel, setGeneratingExcel] = useState(false);

  useEffect(() => {
    if (!selectedType && types.length > 0) setSelectedType(types[0].id);
  }, [types, selectedType]);

  const reportType: ReportTypeMeta | undefined = types.find((r) => r.id === selectedType);

  const params = useMemo(() => {
    if (!reportType) return { year };
    if (reportType.frequency === "MONTHLY") return { year, month };
    if (reportType.frequency === "QUARTERLY") return { year, quarter };
    return { year }; // ANNUAL and SNAPSHOT (SNAPSHOT ignores year server-side)
  }, [reportType, year, month, quarter]);

  const { data: report, isFetching } = useQuery({
    queryKey: ["report", selectedType, params],
    queryFn: () => reportsApi.generate(selectedType, params),
    enabled: !!selectedType,
  });

  // ─── Generate PDF ─────────────────────────────────────────────────────────
  const generatePDF = async () => {
    if (!report) return;
    setGenerating(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF("p", "mm", "a4");
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 14;

      doc.setFillColor(26, 58, 42);
      doc.rect(0, 0, pageW, 28, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9);
      doc.text("GOVERNMENT OF UNION TERRITORY OF JAMMU & KASHMIR", margin, 10);
      doc.text("Department of Agriculture Production and Farmers Welfare — JKCIP-PMU", margin, 15);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text(report.title, margin, 23);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        `Period: ${report.periodLabel}   |   Scope: ${report.scopeLabel}   |   CONFIDENTIAL`,
        pageW - margin, 23, { align: "right" },
      );

      let y = 36;
      const addSection = (title: string) => {
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(26, 58, 42);
        doc.text(title, margin, y);
        doc.setDrawColor(26, 58, 42);
        doc.setLineWidth(0.4);
        doc.line(margin, y + 1.5, pageW - margin, y + 1.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(50, 50, 50);
        y += 7;
      };
      const checkPage = (neededHeight = 20) => {
        if (y + neededHeight > 270) { doc.addPage(); y = 20; }
      };

      report.sections.forEach((section, si) => {
        checkPage(25);
        addSection(`${si + 1}. ${section.title}`);

        if (section.kpis && section.kpis.length > 0) {
          autoTable(doc, {
            startY: y,
            head: [["Metric", "Value"]],
            body: section.kpis.map((k) => [k.label, kpiDisplay(k)]),
            margin: { left: margin, right: margin },
            styles: { fontSize: 9, cellPadding: 2.5 },
            headStyles: { fillColor: [21, 128, 61], textColor: 255, fontStyle: "bold" },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            columnStyles: { 0: { fontStyle: "bold", cellWidth: 90 } },
          });
          y = (doc as any).lastAutoTable.finalY + 8;
        }

        if (section.table && section.table.rows.length > 0) {
          autoTable(doc, {
            startY: y,
            head: [section.table.columns],
            body: section.table.rows.map((row) => row.map((cell, ci) => cellDisplay(section.table!.columns[ci], cell))),
            margin: { left: margin, right: margin },
            styles: { fontSize: 7.5, cellPadding: 1.8 },
            headStyles: { fillColor: [21, 128, 61], textColor: 255, fontStyle: "bold", fontSize: 8 },
            alternateRowStyles: { fillColor: [248, 250, 252] },
          });
          y = (doc as any).lastAutoTable.finalY + 10;
        } else if (section.table) {
          doc.setFontSize(8.5);
          doc.setTextColor(148, 163, 184);
          doc.text("No records for this period.", margin, y);
          y += 8;
        }
      });

      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(150);
        doc.text(
          `JKCIP-PMU | DAP&FW, Government of UTJ&K | IFAD Co-financed | Page ${i} of ${pageCount}`,
          pageW / 2, 290, { align: "center" },
        );
      }

      const filename = `JKCIP_${report.reportType}_${report.periodLabel.replace(/[\s,–()]/g, "_")}.pdf`;
      doc.save(filename);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("PDF generation failed. Check console for details.");
    } finally {
      setGenerating(false);
    }
  };

  // ─── Generate Excel ────────────────────────────────────────────────────────
  const generateExcel = async () => {
    if (!report) return;
    setGeneratingExcel(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const headerRow = [`JKCIP-PMU | ${report.title} | Period: ${report.periodLabel} | Scope: ${report.scopeLabel}`];

      const kpiRows = report.sections.filter((s) => s.kpis?.length).flatMap((s) => [
        [s.title], ...s.kpis!.map((k) => [k.label, k.value]), [],
      ]);
      const wsSummary = XLSX.utils.aoa_to_sheet([headerRow, [], ["SUMMARY"], [], ...kpiRows]);
      XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

      report.sections.filter((s) => s.table).forEach((section, i) => {
        const t = section.table!;
        const ws = XLSX.utils.aoa_to_sheet([headerRow, [], [t.title], t.columns, ...t.rows]);
        const sheetName = `${i + 1} ${t.title}`.replace(/[\\/?*[\]:]/g, "").substring(0, 31) || `Sheet${i + 1}`;
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      const filename = `JKCIP_${report.reportType}_${report.periodLabel.replace(/[\s,–()]/g, "_")}.xlsx`;
      XLSX.writeFile(wb, filename);
    } catch (err) {
      console.error("Excel generation failed:", err);
      alert("Excel generation failed. Check console.");
    } finally {
      setGeneratingExcel(false);
    }
  };

  return (
    <div className="space-y-4 max-w-[1400px]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500">All reports are generated from live MIS data and exported as downloadable files</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-brand-700 bg-brand-50 border border-brand-200 px-3 py-1.5 rounded-lg">
          <div className="w-1.5 h-1.5 rounded-full bg-brand-600 animate-pulse" />
          Live data — {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Left — Report selector */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-1">Select Report Type</p>
          {types.map((rt) => {
            const Icon = ICONS[rt.id] ?? FileText;
            const isSelected = selectedType === rt.id;
            return (
              <button key={rt.id} onClick={() => setSelectedType(rt.id)}
                className={cn(
                  "w-full text-left p-3.5 rounded-xl border transition-all",
                  isSelected
                    ? "bg-brand-700 border-brand-700 text-white shadow-md"
                    : "bg-white border-slate-200 hover:border-brand-300 hover:bg-brand-50",
                )}>
                <div className="flex items-start gap-3">
                  <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", isSelected ? "text-white" : "text-brand-700")} />
                  <div className="min-w-0">
                    <p className={cn("text-sm font-semibold leading-tight", isSelected ? "text-white" : "text-slate-800")}>
                      {rt.title}
                    </p>
                    <p className={cn("text-[11px] mt-0.5 leading-tight", isSelected ? "text-white/70" : "text-slate-500")}>
                      {rt.subtitle}
                    </p>
                    <span className={cn("inline-block mt-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded",
                      isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                    )}>
                      {rt.frequency === "SNAPSHOT" ? "Cumulative" : rt.frequency[0] + rt.frequency.slice(1).toLowerCase()}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right — Configuration + Preview + Export */}
        <div className="col-span-2 space-y-4">
          {/* Period selector */}
          {reportType && reportType.frequency !== "SNAPSHOT" && (
            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Report Period</p>
              <div className="flex items-center gap-3 flex-wrap">
                <div>
                  <label className="form-label">{reportType.frequency === "ANNUAL" ? "Financial Year" : "Year"}</label>
                  <select className="form-select w-28 py-1.5 text-sm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                    {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                {reportType.frequency === "MONTHLY" && (
                  <div>
                    <label className="form-label">Month</label>
                    <select className="form-select w-36 py-1.5 text-sm" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                      {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                    </select>
                  </div>
                )}
                {reportType.frequency === "QUARTERLY" && (
                  <div>
                    <label className="form-label">Quarter</label>
                    <select className="form-select w-40 py-1.5 text-sm" value={quarter} onChange={(e) => setQuarter(Number(e.target.value))}>
                      {QUARTERS.map((q, i) => <option key={i + 1} value={i + 1}>{q}</option>)}
                    </select>
                  </div>
                )}
                <div className="ml-auto flex items-end pb-0.5">
                  <div className="flex items-center gap-2 bg-saffron-50 border border-saffron-200 rounded-lg px-3 py-1.5">
                    <Calendar className="w-3.5 h-3.5 text-saffron-700" />
                    <span className="text-sm font-semibold text-saffron-800">{report?.periodLabel ?? "…"}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Preview */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-slate-800">{report?.title ?? reportType?.title ?? "Select a report"}</h3>
                <p className="text-xs text-slate-500">
                  {report ? `${report.periodLabel} · ${report.scopeLabel}` : "Preview"}
                </p>
              </div>
              <span className="badge bg-brand-100 text-brand-700 text-xs">Live Data</span>
            </div>

            {isFetching && (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-8 justify-center">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading report…
              </div>
            )}

            {report && !isFetching && (
              <div className="space-y-5">
                {report.sections.map((section, si) => (
                  <div key={si}>
                    <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">{section.title}</p>

                    {section.kpis && (
                      <div className="grid grid-cols-3 gap-3 mb-3">
                        {section.kpis.map((k) => (
                          <div key={k.label} className="rounded-xl p-3 flex items-center gap-3 bg-brand-50">
                            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-brand-700" />
                            <div>
                              <p className="text-lg font-bold font-display leading-tight text-brand-700">{kpiDisplay(k)}</p>
                              <p className="text-[10px] text-slate-600">{k.label}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {section.table && (
                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        {section.table.rows.length === 0 ? (
                          <p className="text-xs text-slate-400 p-4 text-center">No records for this period.</p>
                        ) : (
                          <div className="overflow-x-auto max-h-64 overflow-y-auto">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-50 sticky top-0">
                                <tr>
                                  {section.table.columns.map((c) => (
                                    <th key={c} className="text-left font-semibold text-slate-600 px-3 py-2 whitespace-nowrap">{c}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {section.table.rows.slice(0, 25).map((row, ri) => (
                                  <tr key={ri} className="border-t border-slate-100">
                                    {row.map((cell, ci) => (
                                      <td key={ci} className="px-3 py-1.5 text-slate-700 whitespace-nowrap">
                                        {cellDisplay(section.table!.columns[ci], cell)}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {section.table.rows.length > 25 && (
                          <p className="text-[11px] text-slate-400 px-3 py-1.5 bg-slate-50 border-t border-slate-100">
                            Showing 25 of {section.table.rows.length} rows — full data is in the export.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Export buttons */}
          <div className="card p-5">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Export Report</p>
            <div className="flex gap-3">
              <button onClick={generatePDF} disabled={generating || !report}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                {generating ? (
                  <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Generating PDF…</>
                ) : (
                  <><FileText className="w-4 h-4" />Export as PDF</>
                )}
              </button>
              <button onClick={generateExcel} disabled={generatingExcel || !report}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-green-700 hover:bg-green-800 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                {generatingExcel ? (
                  <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Generating Excel…</>
                ) : (
                  <><FileSpreadsheet className="w-4 h-4" />Export as Excel</>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 text-center">
              Files are generated from live data and downloaded directly to your device
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
