import { useState, useEffect } from 'react'
import { Download, FileSpreadsheet, FileText, Printer, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { formatPrice } from '../../data/content'
import { formatISTDateTime } from '../../utils/dateTime'
import DateRangeFilter from '../../components/admin/DateRangeFilter'

export default function AdminReportsPage() {
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')

  const loadReports = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (fromDate) params.append('fromDate', fromDate)
      if (toDate) params.append('toDate', toDate)
      if (selectedProductId) params.append('productId', selectedProductId)
      const data = await apiRequest(`/reports/sales?${params.toString()}`, { isAdmin: true })
      setReportData(data)
    } catch (err) {
      console.error('Reports load error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [fromDate, toDate, selectedProductId])

  const {
    totals,
    sourceBreakdown = [],
    paymentBreakdown = [],
    productSales = [],
    expenseByCategory = [],
    expensesList = [],
    allProducts = [],
    deliveryStats,
    firstOrderStats,
  } = reportData || {}

  const totalRevenue = totals?.total_revenue || 0
  const totalOrders = totals?.total_orders || 0
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0
  const totalMakingCost = totals?.total_making_cost || 0
  const totalParcelCost = totals?.total_parcel_cost || 0
  const totalItemCost = totalMakingCost + totalParcelCost
  const grossProfit = totals?.gross_profit ?? (totalRevenue - totalItemCost)
  const totalExpenses = totals?.total_expenses || 0
  const totalPurchases = totals?.total_purchases || 0
  const netProfit = totals?.net_profit ?? (grossProfit - totalExpenses - totalPurchases)

  const selectedProductSummary = selectedProductId
    ? productSales.find((p) => p.product_id === selectedProductId) || null
    : null

  const periodTag = fromDate || toDate ? `${fromDate || 'start'}_to_${toDate || 'today'}` : 'all_time'

  // ─── EXPORT: CSV ───
  const exportCSV = () => {
    const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const lines = [
      ['Choco D\'or - Sales, Expenses & Product Profit Report'],
      ['Period', `${fromDate || 'All Time'} to ${toDate || 'Present'}`],
      [],
      ['SUMMARY METRICS', 'AMOUNT / VALUE'],
      ['Total Orders', totalOrders],
      ['Total Revenue', totalRevenue],
      ['Making Cost (Products)', totalMakingCost],
      ['Parcel Cost (Packaging)', totalParcelCost],
      ['Gross Profit', grossProfit],
      ['Operating Expenses', totalExpenses],
      ['Stock Purchases', totalPurchases],
      ['Net Profit', netProfit],
      [],
      ['PRODUCT SALES, COST & PROFIT'],
      ['Product', 'Units Sold', 'Revenue (INR)', 'Making Cost (INR)', 'Parcel Cost (INR)', 'Total Cost (INR)', 'Profit (INR)', 'Margin %', 'Loyalty Points'],
      ...productSales.map((p) => {
        const margin = p.total_revenue > 0 ? ((p.profit / p.total_revenue) * 100).toFixed(1) : '0.0'
        return [
          p.name,
          p.quantity_sold,
          p.total_revenue,
          p.making_cost_total || 0,
          p.parcel_cost_total || 0,
          p.total_cost || 0,
          p.profit || 0,
          `${margin}%`,
          p.total_points_issued || 0,
        ]
      }),
      [],
      ['STORE EXPENSES BY CATEGORY'],
      ['Category', 'Entries', 'Total Amount (INR)'],
      ...expenseByCategory.map((e) => [e.category, e.count, e.total]),
      [],
      ['DETAILED EXPENSE LOG'],
      ['Date', 'Category', 'Paid By', 'Amount (INR)', 'Notes'],
      ...expensesList.map((e) => [e.date, e.category, e.paid_by, e.amount, e.notes || '']),
    ]

    const csv = '\uFEFF' + lines.map((row) => row.map(esc).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chocodor_report_${periodTag}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ─── EXPORT: EXCEL (.xls) ───
  const exportExcel = () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <h2>Choco D'or — Sales, Expenses & Product Profit Report (${fromDate || 'All Time'} to ${toDate || 'Present'})</h2>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr><th colspan="2" style="background:#5B2333;color:#fff;">Executive Summary</th></tr>
          <tr><td>Total Orders</td><td>${totalOrders}</td></tr>
          <tr><td>Total Revenue</td><td>${totalRevenue}</td></tr>
          <tr><td>Making Cost</td><td>${totalMakingCost}</td></tr>
          <tr><td>Parcel Cost</td><td>${totalParcelCost}</td></tr>
          <tr><td>Gross Profit</td><td>${grossProfit}</td></tr>
          <tr><td>Operating Expenses</td><td>${totalExpenses}</td></tr>
          <tr><td>Stock Purchases</td><td>${totalPurchases}</td></tr>
          <tr><td><b>Net Profit</b></td><td><b>${netProfit}</b></td></tr>
        </table>
        <br/>
        <h3>Product-wise Sales, Cost & Profit</h3>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr style="background:#F2F4F7;">
            <th>Product</th><th>Units Sold</th><th>Revenue</th><th>Making Cost</th><th>Parcel Cost</th><th>Total Cost</th><th>Profit</th><th>Margin %</th>
          </tr>
          ${productSales
            .map((p) => {
              const margin = p.total_revenue > 0 ? ((p.profit / p.total_revenue) * 100).toFixed(1) : '0.0'
              return `<tr><td>${p.name}</td><td>${p.quantity_sold}</td><td>${p.total_revenue}</td><td>${p.making_cost_total || 0}</td><td>${p.parcel_cost_total || 0}</td><td>${p.total_cost || 0}</td><td>${p.profit || 0}</td><td>${margin}%</td></tr>`
            })
            .join('')}
        </table>
        <br/>
        <h3>Store Expenses</h3>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr style="background:#F2F4F7;"><th>Date</th><th>Category</th><th>Paid By</th><th>Amount</th><th>Notes</th></tr>
          ${expensesList
            .map((e) => `<tr><td>${e.date}</td><td>${e.category}</td><td>${e.paid_by}</td><td>${e.amount}</td><td>${e.notes || ''}</td></tr>`)
            .join('')}
        </table>
      </body>
      </html>
    `
    const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chocodor_report_${periodTag}.xls`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ─── EXPORT: PDF (Clean Print-to-PDF) ───
  const exportPDF = () => {
    const existing = document.getElementById('chocodor_report_pdf_frame')
    if (existing) existing.remove()

    const iframe = document.createElement('iframe')
    iframe.id = 'chocodor_report_pdf_frame'
    iframe.style.position = 'fixed'
    iframe.style.left = '-9999px'
    iframe.style.top = '0'
    iframe.style.width = '210mm'
    iframe.style.height = '100%'
    iframe.style.border = '0'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow.document
    doc.open()
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Choco D'or Report (${periodTag})</title>
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            body { font-family: Arial, Helvetica, sans-serif; color: #101828; font-size: 11px; margin: 0; }
            h1 { font-size: 18px; margin: 0 0 4px; }
            h3 { font-size: 13px; margin: 16px 0 6px; border-bottom: 1px solid #EAECF0; padding-bottom: 4px; }
            .sub { color: #667085; font-size: 11px; margin-bottom: 12px; }
            .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
            .kpi { border: 1px solid #EAECF0; border-radius: 8px; padding: 8px 10px; }
            .kpi-l { font-size: 9.5px; color: #667085; text-transform: uppercase; font-weight: bold; }
            .kpi-v { font-size: 14px; font-weight: bold; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th, td { border: 1px solid #EAECF0; padding: 6px 8px; text-align: left; font-size: 10.5px; }
            th { background: #F9FAFB; font-weight: bold; }
          </style>
        </head>
        <body>
          <h1>Choco D'or — Sales, Expenses &amp; Product Profit Report</h1>
          <div class="sub">Period: ${fromDate || 'All Time'} to ${toDate || 'Present'} &bull; Generated ${formatISTDateTime(new Date())}</div>
          <div class="kpis">
            <div class="kpi"><div class="kpi-l">Revenue</div><div class="kpi-v">${formatPrice(totalRevenue)}</div></div>
            <div class="kpi"><div class="kpi-l">Making &amp; Parcel Cost</div><div class="kpi-v">${formatPrice(totalItemCost)}</div></div>
            <div class="kpi"><div class="kpi-l">Gross Profit</div><div class="kpi-v">${formatPrice(grossProfit)}</div></div>
            <div class="kpi"><div class="kpi-l">Expenses + Net Profit</div><div class="kpi-v">${formatPrice(totalExpenses)} / ${formatPrice(netProfit)}</div></div>
          </div>
          <h3>Product-wise Sales, Expenses &amp; Profit</h3>
          <table>
            <thead><tr><th>Product</th><th>Units</th><th>Revenue</th><th>Making Cost</th><th>Parcel Cost</th><th>Total Cost</th><th>Profit</th><th>Margin</th></tr></thead>
            <tbody>
              ${productSales
                .map((p) => {
                  const margin = p.total_revenue > 0 ? ((p.profit / p.total_revenue) * 100).toFixed(1) : '0.0'
                  return `<tr><td>${p.name}</td><td>${p.quantity_sold}</td><td>${formatPrice(p.total_revenue)}</td><td>${formatPrice(p.making_cost_total || 0)}</td><td>${formatPrice(p.parcel_cost_total || 0)}</td><td>${formatPrice(p.total_cost || 0)}</td><td><b>${formatPrice(p.profit || 0)}</b></td><td>${margin}%</td></tr>`
                })
                .join('')}
            </tbody>
          </table>
          <h3>Store Expenses</h3>
          <table>
            <thead><tr><th>Date</th><th>Category</th><th>Paid By</th><th>Amount</th><th>Notes</th></tr></thead>
            <tbody>
              ${expensesList.length === 0
                ? '<tr><td colspan="5">No expenses recorded in this period.</td></tr>'
                : expensesList.map((e) => `<tr><td>${e.date}</td><td>${e.category}</td><td>${e.paid_by}</td><td>${formatPrice(e.amount)}</td><td>${e.notes || ''}</td></tr>`).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `)
    doc.close()
    setTimeout(() => {
      iframe.contentWindow.focus()
      iframe.contentWindow.print()
    }, 250)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* ─── TOP HEADER + EXPORT BUTTONS ─── */}
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Sales, Expenses &amp; Product Profit Reports</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; Product Costing, Store Expenses &amp; Export</div>
        </div>
        <div className="pos-topbar__actions">
          <button type="button" className="pos-action-pill" onClick={exportCSV}>
            <Download size={13} /> CSV
          </button>
          <button type="button" className="pos-action-pill" style={{ color: '#15803D', borderColor: '#BBF7D0', background: '#ECFDF3' }} onClick={exportExcel}>
            <FileSpreadsheet size={13} /> Excel
          </button>
          <button type="button" className="pos-action-pill pos-action-pill--primary" onClick={exportPDF}>
            <Printer size={13} /> PDF / Print
          </button>
          <button type="button" className="pos-action-pill" onClick={loadReports}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* ─── DATE FILTER + PRODUCT SELECTOR ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', alignItems: 'center' }}>
        <DateRangeFilter
          fromDate={fromDate}
          toDate={toDate}
          onChange={(from, to) => {
            setFromDate(from)
            setToDate(to)
          }}
        />

        <div className="admin-card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#344054', whiteSpace: 'nowrap' }}>
            Product Filter:
          </span>
          <select
            className="pos-select"
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            style={{ padding: '7px 10px', fontSize: '12.5px' }}
          >
            <option value="">All Products ({allProducts.length})</option>
            {allProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {selectedProductId && (
            <button type="button" className="pos-action-pill" style={{ padding: '6px 10px', fontSize: '11.5px' }} onClick={() => setSelectedProductId('')}>
              Clear
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="admin-card" style={{ padding: '48px', textAlign: 'center', color: '#667085' }}>
          Aggregating sales, expenses, and product profit...
        </div>
      ) : (
        <>
          {/* ─── 1. EXECUTIVE PROFIT & EXPENSE KPI CARDS ─── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Total Revenue', val: formatPrice(totalRevenue), sub: `${totalOrders} orders • AOV ${formatPrice(avgOrderValue)}`, color: '#16A34A' },
              { label: 'Making & Parcel Cost', val: formatPrice(totalItemCost), sub: `Making ${formatPrice(totalMakingCost)} • Parcel ${formatPrice(totalParcelCost)}`, color: '#D97706' },
              { label: 'Gross Profit', val: formatPrice(grossProfit), sub: 'Revenue − Item & Parcel Cost', color: '#4F46E5' },
              { label: 'Store Expenses', val: formatPrice(totalExpenses), sub: `Stock Purchases ${formatPrice(totalPurchases)}`, color: '#DC2626' },
              { label: 'Net Profit', val: formatPrice(netProfit), sub: 'Gross Profit − Expenses & Purchases', color: netProfit >= 0 ? '#16A34A' : '#DC2626' },
            ].map((kpi) => (
              <div key={kpi.label} className="admin-card" style={{ padding: '14px 16px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#667085' }}>{kpi.label}</div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: kpi.color, marginTop: '4px' }}>{kpi.val}</div>
                <div style={{ fontSize: '11px', color: '#98A2B3', marginTop: '4px' }}>{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* ─── SELECTED PRODUCT PROFIT SPOTLIGHT ─── */}
          {selectedProductId && (
            <div className="admin-card" style={{ borderColor: '#5B2333', background: '#FBF3F5' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#5B2333', textTransform: 'uppercase' }}>Selected Product Breakdown</span>
                  <h3 style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                    {selectedProductSummary?.name || allProducts.find((p) => p.id === selectedProductId)?.name || 'Product'}
                  </h3>
                </div>
                <button type="button" className="pos-action-pill" onClick={() => setSelectedProductId('')}>
                  Show All Products
                </button>
              </div>
              {selectedProductSummary ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                  {[
                    ['Units Sold', selectedProductSummary.quantity_sold],
                    ['Revenue', formatPrice(selectedProductSummary.total_revenue)],
                    ['Making Cost', formatPrice(selectedProductSummary.making_cost_total || 0)],
                    ['Parcel Cost', formatPrice(selectedProductSummary.parcel_cost_total || 0)],
                    ['Total Cost', formatPrice(selectedProductSummary.total_cost || 0)],
                    ['Product Profit', formatPrice(selectedProductSummary.profit || 0)],
                  ].map(([lbl, val]) => (
                    <div key={lbl} style={{ background: '#FFFFFF', border: '1px solid #E6C5CE', borderRadius: '10px', padding: '10px 12px' }}>
                      <div style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>{lbl}</div>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#101828', marginTop: '2px' }}>{val}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '13px', color: '#667085' }}>No sales recorded for this product in the selected period.</div>
              )}
            </div>
          )}

          {/* ─── 2. PRODUCT SALES, EXPENSES & PROFIT RANKING TABLE ─── */}
          <div className="admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>
                  Product Sales, Costing &amp; Profit Ranking
                </h3>
                <span style={{ fontSize: '12px', color: '#667085' }}>Click any product row to inspect its cost &amp; profit breakdown</span>
              </div>
            </div>

            <div className="table-responsive admin-scroll-panel admin-scroll-panel--md">
              <table className="admin-table" style={{ margin: 0, width: '100%', whiteSpace: 'nowrap' }}>
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>#</th>
                    <th>Product</th>
                    <th style={{ textAlign: 'center' }}>Units Sold</th>
                    <th style={{ textAlign: 'right' }}>Revenue</th>
                    <th style={{ textAlign: 'right' }}>Making Cost</th>
                    <th style={{ textAlign: 'right' }}>Parcel Cost</th>
                    <th style={{ textAlign: 'right' }}>Total Cost</th>
                    <th style={{ textAlign: 'right' }}>Profit</th>
                    <th style={{ textAlign: 'right' }}>Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {productSales.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', color: '#667085', padding: '28px' }}>
                        No product sales recorded in this timeframe.
                      </td>
                    </tr>
                  ) : (
                    productSales.map((p, idx) => {
                      const margin = p.total_revenue > 0 ? ((p.profit / p.total_revenue) * 100).toFixed(1) : '0.0'
                      const isSelected = selectedProductId === p.product_id
                      return (
                        <tr
                          key={p.product_id || idx}
                          onClick={() => setSelectedProductId(isSelected ? '' : p.product_id)}
                          style={{ cursor: 'pointer', background: isSelected ? '#FBF3F5' : undefined }}
                        >
                          <td style={{ fontWeight: 700, color: '#667085' }}>#{idx + 1}</td>
                          <td><strong style={{ color: '#101828' }}>{p.name}</strong></td>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>{p.quantity_sold}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatPrice(p.total_revenue)}</td>
                          <td style={{ textAlign: 'right', color: '#D97706', fontWeight: 600 }}>{formatPrice(p.making_cost_total || 0)}</td>
                          <td style={{ textAlign: 'right', color: '#D97706', fontWeight: 600 }}>{formatPrice(p.parcel_cost_total || 0)}</td>
                          <td style={{ textAlign: 'right', color: '#DC2626', fontWeight: 700 }}>{formatPrice(p.total_cost || 0)}</td>
                          <td style={{ textAlign: 'right', color: (p.profit || 0) >= 0 ? '#16A34A' : '#DC2626', fontWeight: 800 }}>
                            {formatPrice(p.profit || 0)}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>{margin}%</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ─── 3. STORE EXPENSES BREAKDOWN + CHANNELS & PAYMENTS ─── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
            {/* Store Expenses by Category */}
            <div className="admin-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Store Expenses by Category</h3>
                  <span style={{ fontSize: '12px', color: '#667085' }}>Total {formatPrice(totalExpenses)} across {expensesList.length} entries</span>
                </div>
              </div>
              <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
                <table className="admin-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th style={{ textAlign: 'center' }}>Count</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenseByCategory.length === 0 ? (
                      <tr><td colSpan={3} style={{ textAlign: 'center', color: '#667085', padding: '20px' }}>No expenses recorded in this period.</td></tr>
                    ) : (
                      expenseByCategory.map((e) => (
                        <tr key={e.category}>
                          <td><strong>{e.category}</strong></td>
                          <td style={{ textAlign: 'center' }}>{e.count}</td>
                          <td style={{ textAlign: 'right', color: '#DC2626', fontWeight: 700 }}>{formatPrice(e.total)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment Methods */}
            <div className="admin-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#101828' }}>Payment Settlements</h3>
                  <span style={{ fontSize: '12px', color: '#667085' }}>Cash / UPI / Card / Split</span>
                </div>
              </div>
              <div className="table-responsive admin-scroll-panel admin-scroll-panel--sm">
                <table className="admin-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>Method</th>
                      <th style={{ textAlign: 'center' }}>Orders</th>
                      <th style={{ textAlign: 'right' }}>Volume</th>
                      <th style={{ textAlign: 'right' }}>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentBreakdown.length === 0 ? (
                      <tr><td colSpan={4} style={{ textAlign: 'center', color: '#667085', padding: '20px' }}>No settled payments yet.</td></tr>
                    ) : (
                      paymentBreakdown.map((pm) => {
                        const share = totalRevenue > 0 ? Math.round((pm.total_amount / totalRevenue) * 100) : 0
                        return (
                          <tr key={pm.payment_method}>
                            <td><strong>{pm.payment_method}</strong></td>
                            <td style={{ textAlign: 'center' }}>{pm.count}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatPrice(pm.total_amount)}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700 }}>{share}%</td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ─── 4. CHANNELS & LOGISTICS STRIP ─── */}
          <div className="admin-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '11.5px', color: '#667085', fontWeight: 600 }}>Sales Channels</div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#101828', marginTop: '4px' }}>
                {sourceBreakdown.map((s) => `${s.order_source === 'OFFLINE' ? 'POS' : 'Online'}: ${s.count} (${formatPrice(s.revenue)})`).join(' • ') || 'No orders'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: '#667085', fontWeight: 600 }}>Free vs Paid Deliveries</div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#16A34A', marginTop: '4px' }}>
                {deliveryStats?.free_deliveries || 0} Free &bull; {deliveryStats?.paid_deliveries || 0} Paid ({formatPrice(deliveryStats?.delivery_revenue || 0)})
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: '#667085', fontWeight: 600 }}>First-Order Promos</div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#101828', marginTop: '4px' }}>
                {firstOrderStats?.offers_used || 0} uses ({formatPrice(firstOrderStats?.total_discount_given || 0)})
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
