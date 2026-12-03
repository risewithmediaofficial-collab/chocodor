import { useState, useEffect } from 'react'
import { apiRequest } from '../api/client'
import { formatPrice } from '../data/content'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { printElement } from '../utils/printHelper'
import { getPrinterConfig, isPrinterConnected, printInvoiceDirect } from '../utils/thermalPrinter'
import ThermalPrinterModal from './ThermalPrinterModal'
import logoImg from '../assets/logo.jpg'

export default function InvoiceModal({ orderId, invoiceNumber, onClose, autoPrint = false }) {
  useBodyScrollLock(true)
  const [invoiceData, setInvoiceData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [printLayout, setPrintLayout] = useState('thermal') // 'thermal' | 'a4'
  const [printerConnected, setPrinterConnected] = useState(() => isPrinterConnected())
  const [printerModalOpen, setPrinterModalOpen] = useState(false)
  const [printerCfg, setPrinterCfg] = useState(() => getPrinterConfig())

  useEffect(() => {
    const syncCfg = () => setPrinterCfg(getPrinterConfig())
    window.addEventListener('chocodor:printer-config-changed', syncCfg)
    return () => window.removeEventListener('chocodor:printer-config-changed', syncCfg)
  }, [])

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableOrTokenLabel = invoice.table_or_token_no || ''
  const showKot = printLayout === 'thermal' && Boolean(printerCfg.printKotFirst)
  const billCopies =
    printLayout === 'thermal' && printerCfg.printMerchantCopy
      ? ['CUSTOMER COPY', 'MERCHANT COPY']
      : [null]

  const renderBillCopy = (copyLabel, idx) => (
    <div
      key={copyLabel || idx}
      className="thermal-ticket"
      style={{
        width: '100%',
        marginTop: idx > 0 || showKot ? '14px' : '0',
        paddingTop: idx > 0 || showKot ? '12px' : '0',
        borderTop: idx > 0 || showKot ? '2px dashed rgba(61,37,30,0.28)' : 'none',
      }}
    >
      {/* Header Section (Centered) */}
      <div style={{ textAlign: 'center', marginBottom: '6px', width: '100%' }}>
        <img
          src={logoImg}
          alt="Logo"
          style={{
            width: '42px',
            height: '42px',
            margin: '0 auto 4px',
            borderRadius: '6px',
            objectFit: 'cover',
            display: 'block',
            filter: 'contrast(140%) grayscale(100%)',
          }}
        />

        <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#000' }}>
          {business.name || "Choco D'or"}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', width: '100%', margin: '2px auto 0', lineHeight: 1.2, textAlign: 'center' }}>
          {storeAddress}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', marginTop: '1px' }}>
          Ph: {storePhone}
        </div>
        {Boolean(business.enableGst) && (
          <div style={{ fontSize: '9px', color: '#000' }}>
            GSTIN: {storeGst}
          </div>
        )}
        <div style={{ fontSize: '9px', color: '#000' }}>
          FSSAI: {storeFssai}
        </div>
        <div style={{ fontWeight: 900, fontSize: '11px', marginTop: '3px', letterSpacing: '0.05em', color: '#000' }}>
          *** TAX INVOICE ***
        </div>
        {copyLabel && (
          <div style={{ fontWeight: 900, fontSize: '10px', marginTop: '2px', letterSpacing: '0.06em', color: '#000' }}>
            [ {copyLabel} ]
          </div>
        )}
      </div>

      {/* Customer & Bill Identifier Details (Justified) */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: '6px' }}>
          <span style={{ textTransform: 'uppercase' }}>{invoice.customer_name || 'WALK-IN GUEST'}</span>
          <span>{invoice.customer_mobile || ''}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span style={{ fontWeight: 800 }}>Inv: {invoice.invoice_number}</span>
          <span>{totalItemsCount} Qty</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span>
            {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
            {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontWeight: 800 }}>
            {tableOrTokenLabel ? `${tableOrTokenLabel} (${orderTypeLabel})` : orderTypeLabel}
          </span>
        </div>
      </div>

      {/* Item Table (Full 100% Width) */}
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '3px 0', fontSize: '10.5px', color: '#000' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ padding: '2px 0', textAlign: 'left', width: '46%', fontWeight: 800, color: '#000' }}>ITEM</th>
            <th style={{ padding: '2px 0', textAlign: 'center', width: '12%', fontWeight: 800, color: '#000' }}>QTY</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '18%', fontWeight: 800, color: '#000' }}>RATE</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '24%', fontWeight: 800, color: '#000' }}>AMT</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, itemIdx) => (
            <tr key={itemIdx} style={{ verticalAlign: 'top' }}>
              <td style={{ padding: '2px 2px 1px 0', wordBreak: 'break-word' }}>
                <div style={{ fontWeight: 700, color: '#000' }}>{item.product_name_snapshot || item.name}</div>
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'center', fontWeight: 700, color: '#000' }}>
                {item.quantity}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', color: '#000' }}>
                {Number(item.unit_price_snapshot || item.price || 0).toFixed(0)}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', fontWeight: 800, color: '#000' }}>
                {Number((item.unit_price_snapshot || item.price || 0) * item.quantity).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Subtotal and Tax Breakdown */}
      <div style={{ borderTop: '1px solid #000', paddingTop: '4px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
          <span>Sub Total</span>
          <span>₹ {Number(taxableSubtotal).toFixed(2)}</span>
        </div>

        {Boolean(business.enableGst) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>CGST 2.5%</span>
              <span>₹ {cgstAmount.toFixed(2)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>SGST 2.5%</span>
              <span>₹ {sgstAmount.toFixed(2)}</span>
            </div>
          </>
        )}

        {invoice.delivery_charge > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
            <span>Delivery</span>
            <span>₹ {Number(invoice.delivery_charge).toFixed(2)}</span>
          </div>
        )}

        {invoice.first_order_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Discount</span>
            <span>−₹ {Number(invoice.first_order_discount).toFixed(2)}</span>
          </div>
        )}

        {invoice.reward_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Reward Disc</span>
            <span>−₹ {Number(invoice.reward_discount).toFixed(2)}</span>
          </div>
        )}

        {/* Bill Total Rounded (Prominent) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '13px', fontWeight: 900, color: '#000' }}>
          <span>TOTAL (ROUNDED)</span>
          <span style={{ fontSize: '15px' }}>₹ {roundedTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Summary */}
      <div style={{ marginTop: '3px', paddingTop: '2px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        {invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown) ? (
          invoice.payment_breakdown.map((part) => (
            <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid ({part.method}):</span>
              <span>₹ {Number(part.amount || 0).toFixed(2)}</span>
            </div>
          ))
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Paid ({invoice.payment_method || 'UPI'}):</span>
            <span>₹ {roundedTotal.toFixed(2)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1px' }}>
          <span>Change Due:</span>
          <span>₹ 0.00</span>
        </div>
      </div>

      {/* Loyalty and Hospitality Note (Centered) */}
      <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: '1px dashed #000', textAlign: 'center', fontSize: '9.5px', color: '#000', lineHeight: 1.25 }}>
        <div style={{ fontWeight: 800, color: '#000' }}>
          👑 +{invoice.royalty_points_earned || 0} Loyalty Points Earned!
        </div>
        <div style={{ marginTop: '1px', color: '#000' }}>
          Thank You! Visit Again — Choco D&apos;or
        </div>
        <div style={{ fontSize: '8.5px', color: '#000', marginTop: '2px' }}>
          Helpline: {storePhone}
        </div>
      </div>
    </div>
  )

  return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    async function loadInvoice() {
      try {
        setLoading(true)
        const id = invoiceNumber || orderId
        const data = await apiRequest(`/orders/invoice/${id}`)
        setInvoiceData(data)
      } catch (err) {
        console.error('Failed to load invoice:', err)
      } finally {
        setLoading(false)
      }
    }
    loadInvoice()
  }, [orderId, invoiceNumber])

  const handleConnectUsbPrinter = () => {
    setPrinterModalOpen(true)
  }

  const handlePrint = async () => {
    if (isPrinterConnected() && invoiceData?.invoice) {
      try {
        await printInvoiceDirect(invoiceData)
        return
      } catch (err) {
        console.warn('Direct USB print failed, falling back to browser print:', err)
      }
    }
    printElement('printable-invoice', `Invoice_${invoiceData?.invoice?.invoice_number || 'ChocoDor'}`, printLayout)
  }

  useEffect(() => {
    if (!autoPrint || loading || !invoiceData?.invoice) return
    const timer = setTimeout(async () => {
      if (isPrinterConnected()) {
        try {
          await printInvoiceDirect(invoiceData)
          onClose()
          return
        } catch (err) {
          console.warn('Direct auto-print failed, falling back to browser print:', err)
        }
      }
      printElement('printable-invoice', `Invoice_${invoiceData.invoice.invoice_number || 'ChocoDor'}`, printLayout)
    }, 350)
    const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableOrTokenLabel = invoice.table_or_token_no || ''
  const showKot = printLayout === 'thermal' && Boolean(printerCfg.printKotFirst)
  const billCopies =
    printLayout === 'thermal' && printerCfg.printMerchantCopy
      ? ['CUSTOMER COPY', 'MERCHANT COPY']
      : [null]

  const renderBillCopy = (copyLabel, idx) => (
    <div
      key={copyLabel || idx}
      className="thermal-ticket"
      style={{
        width: '100%',
        marginTop: idx > 0 || showKot ? '14px' : '0',
        paddingTop: idx > 0 || showKot ? '12px' : '0',
        borderTop: idx > 0 || showKot ? '2px dashed rgba(61,37,30,0.28)' : 'none',
      }}
    >
      {/* Header Section (Centered) */}
      <div style={{ textAlign: 'center', marginBottom: '6px', width: '100%' }}>
        <img
          src={logoImg}
          alt="Logo"
          style={{
            width: '42px',
            height: '42px',
            margin: '0 auto 4px',
            borderRadius: '6px',
            objectFit: 'cover',
            display: 'block',
            filter: 'contrast(140%) grayscale(100%)',
          }}
        />

        <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#000' }}>
          {business.name || "Choco D'or"}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', width: '100%', margin: '2px auto 0', lineHeight: 1.2, textAlign: 'center' }}>
          {storeAddress}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', marginTop: '1px' }}>
          Ph: {storePhone}
        </div>
        {Boolean(business.enableGst) && (
          <div style={{ fontSize: '9px', color: '#000' }}>
            GSTIN: {storeGst}
          </div>
        )}
        <div style={{ fontSize: '9px', color: '#000' }}>
          FSSAI: {storeFssai}
        </div>
        <div style={{ fontWeight: 900, fontSize: '11px', marginTop: '3px', letterSpacing: '0.05em', color: '#000' }}>
          *** TAX INVOICE ***
        </div>
        {copyLabel && (
          <div style={{ fontWeight: 900, fontSize: '10px', marginTop: '2px', letterSpacing: '0.06em', color: '#000' }}>
            [ {copyLabel} ]
          </div>
        )}
      </div>

      {/* Customer & Bill Identifier Details (Justified) */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: '6px' }}>
          <span style={{ textTransform: 'uppercase' }}>{invoice.customer_name || 'WALK-IN GUEST'}</span>
          <span>{invoice.customer_mobile || ''}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span style={{ fontWeight: 800 }}>Inv: {invoice.invoice_number}</span>
          <span>{totalItemsCount} Qty</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span>
            {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
            {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontWeight: 800 }}>
            {tableOrTokenLabel ? `${tableOrTokenLabel} (${orderTypeLabel})` : orderTypeLabel}
          </span>
        </div>
      </div>

      {/* Item Table (Full 100% Width) */}
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '3px 0', fontSize: '10.5px', color: '#000' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ padding: '2px 0', textAlign: 'left', width: '46%', fontWeight: 800, color: '#000' }}>ITEM</th>
            <th style={{ padding: '2px 0', textAlign: 'center', width: '12%', fontWeight: 800, color: '#000' }}>QTY</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '18%', fontWeight: 800, color: '#000' }}>RATE</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '24%', fontWeight: 800, color: '#000' }}>AMT</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, itemIdx) => (
            <tr key={itemIdx} style={{ verticalAlign: 'top' }}>
              <td style={{ padding: '2px 2px 1px 0', wordBreak: 'break-word' }}>
                <div style={{ fontWeight: 700, color: '#000' }}>{item.product_name_snapshot || item.name}</div>
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'center', fontWeight: 700, color: '#000' }}>
                {item.quantity}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', color: '#000' }}>
                {Number(item.unit_price_snapshot || item.price || 0).toFixed(0)}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', fontWeight: 800, color: '#000' }}>
                {Number((item.unit_price_snapshot || item.price || 0) * item.quantity).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Subtotal and Tax Breakdown */}
      <div style={{ borderTop: '1px solid #000', paddingTop: '4px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
          <span>Sub Total</span>
          <span>₹ {Number(taxableSubtotal).toFixed(2)}</span>
        </div>

        {Boolean(business.enableGst) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>CGST 2.5%</span>
              <span>₹ {cgstAmount.toFixed(2)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>SGST 2.5%</span>
              <span>₹ {sgstAmount.toFixed(2)}</span>
            </div>
          </>
        )}

        {invoice.delivery_charge > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
            <span>Delivery</span>
            <span>₹ {Number(invoice.delivery_charge).toFixed(2)}</span>
          </div>
        )}

        {invoice.first_order_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Discount</span>
            <span>−₹ {Number(invoice.first_order_discount).toFixed(2)}</span>
          </div>
        )}

        {invoice.reward_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Reward Disc</span>
            <span>−₹ {Number(invoice.reward_discount).toFixed(2)}</span>
          </div>
        )}

        {/* Bill Total Rounded (Prominent) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '13px', fontWeight: 900, color: '#000' }}>
          <span>TOTAL (ROUNDED)</span>
          <span style={{ fontSize: '15px' }}>₹ {roundedTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Summary */}
      <div style={{ marginTop: '3px', paddingTop: '2px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        {invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown) ? (
          invoice.payment_breakdown.map((part) => (
            <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid ({part.method}):</span>
              <span>₹ {Number(part.amount || 0).toFixed(2)}</span>
            </div>
          ))
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Paid ({invoice.payment_method || 'UPI'}):</span>
            <span>₹ {roundedTotal.toFixed(2)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1px' }}>
          <span>Change Due:</span>
          <span>₹ 0.00</span>
        </div>
      </div>

      {/* Loyalty and Hospitality Note (Centered) */}
      <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: '1px dashed #000', textAlign: 'center', fontSize: '9.5px', color: '#000', lineHeight: 1.25 }}>
        <div style={{ fontWeight: 800, color: '#000' }}>
          👑 +{invoice.royalty_points_earned || 0} Loyalty Points Earned!
        </div>
        <div style={{ marginTop: '1px', color: '#000' }}>
          Thank You! Visit Again — Choco D&apos;or
        </div>
        <div style={{ fontSize: '8.5px', color: '#000', marginTop: '2px' }}>
          Helpline: {storePhone}
        </div>
      </div>
    </div>
  )

  return () => clearTimeout(timer)
  }, [autoPrint, loading, invoiceData, printLayout, onClose])

  if (loading) {
    const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableOrTokenLabel = invoice.table_or_token_no || ''
  const showKot = printLayout === 'thermal' && Boolean(printerCfg.printKotFirst)
  const billCopies =
    printLayout === 'thermal' && printerCfg.printMerchantCopy
      ? ['CUSTOMER COPY', 'MERCHANT COPY']
      : [null]

  const renderBillCopy = (copyLabel, idx) => (
    <div
      key={copyLabel || idx}
      className="thermal-ticket"
      style={{
        width: '100%',
        marginTop: idx > 0 || showKot ? '14px' : '0',
        paddingTop: idx > 0 || showKot ? '12px' : '0',
        borderTop: idx > 0 || showKot ? '2px dashed rgba(61,37,30,0.28)' : 'none',
      }}
    >
      {/* Header Section (Centered) */}
      <div style={{ textAlign: 'center', marginBottom: '6px', width: '100%' }}>
        <img
          src={logoImg}
          alt="Logo"
          style={{
            width: '42px',
            height: '42px',
            margin: '0 auto 4px',
            borderRadius: '6px',
            objectFit: 'cover',
            display: 'block',
            filter: 'contrast(140%) grayscale(100%)',
          }}
        />

        <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#000' }}>
          {business.name || "Choco D'or"}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', width: '100%', margin: '2px auto 0', lineHeight: 1.2, textAlign: 'center' }}>
          {storeAddress}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', marginTop: '1px' }}>
          Ph: {storePhone}
        </div>
        {Boolean(business.enableGst) && (
          <div style={{ fontSize: '9px', color: '#000' }}>
            GSTIN: {storeGst}
          </div>
        )}
        <div style={{ fontSize: '9px', color: '#000' }}>
          FSSAI: {storeFssai}
        </div>
        <div style={{ fontWeight: 900, fontSize: '11px', marginTop: '3px', letterSpacing: '0.05em', color: '#000' }}>
          *** TAX INVOICE ***
        </div>
        {copyLabel && (
          <div style={{ fontWeight: 900, fontSize: '10px', marginTop: '2px', letterSpacing: '0.06em', color: '#000' }}>
            [ {copyLabel} ]
          </div>
        )}
      </div>

      {/* Customer & Bill Identifier Details (Justified) */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: '6px' }}>
          <span style={{ textTransform: 'uppercase' }}>{invoice.customer_name || 'WALK-IN GUEST'}</span>
          <span>{invoice.customer_mobile || ''}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span style={{ fontWeight: 800 }}>Inv: {invoice.invoice_number}</span>
          <span>{totalItemsCount} Qty</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span>
            {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
            {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontWeight: 800 }}>
            {tableOrTokenLabel ? `${tableOrTokenLabel} (${orderTypeLabel})` : orderTypeLabel}
          </span>
        </div>
      </div>

      {/* Item Table (Full 100% Width) */}
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '3px 0', fontSize: '10.5px', color: '#000' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ padding: '2px 0', textAlign: 'left', width: '46%', fontWeight: 800, color: '#000' }}>ITEM</th>
            <th style={{ padding: '2px 0', textAlign: 'center', width: '12%', fontWeight: 800, color: '#000' }}>QTY</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '18%', fontWeight: 800, color: '#000' }}>RATE</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '24%', fontWeight: 800, color: '#000' }}>AMT</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, itemIdx) => (
            <tr key={itemIdx} style={{ verticalAlign: 'top' }}>
              <td style={{ padding: '2px 2px 1px 0', wordBreak: 'break-word' }}>
                <div style={{ fontWeight: 700, color: '#000' }}>{item.product_name_snapshot || item.name}</div>
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'center', fontWeight: 700, color: '#000' }}>
                {item.quantity}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', color: '#000' }}>
                {Number(item.unit_price_snapshot || item.price || 0).toFixed(0)}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', fontWeight: 800, color: '#000' }}>
                {Number((item.unit_price_snapshot || item.price || 0) * item.quantity).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Subtotal and Tax Breakdown */}
      <div style={{ borderTop: '1px solid #000', paddingTop: '4px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
          <span>Sub Total</span>
          <span>₹ {Number(taxableSubtotal).toFixed(2)}</span>
        </div>

        {Boolean(business.enableGst) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>CGST 2.5%</span>
              <span>₹ {cgstAmount.toFixed(2)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>SGST 2.5%</span>
              <span>₹ {sgstAmount.toFixed(2)}</span>
            </div>
          </>
        )}

        {invoice.delivery_charge > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
            <span>Delivery</span>
            <span>₹ {Number(invoice.delivery_charge).toFixed(2)}</span>
          </div>
        )}

        {invoice.first_order_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Discount</span>
            <span>−₹ {Number(invoice.first_order_discount).toFixed(2)}</span>
          </div>
        )}

        {invoice.reward_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Reward Disc</span>
            <span>−₹ {Number(invoice.reward_discount).toFixed(2)}</span>
          </div>
        )}

        {/* Bill Total Rounded (Prominent) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '13px', fontWeight: 900, color: '#000' }}>
          <span>TOTAL (ROUNDED)</span>
          <span style={{ fontSize: '15px' }}>₹ {roundedTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Summary */}
      <div style={{ marginTop: '3px', paddingTop: '2px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        {invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown) ? (
          invoice.payment_breakdown.map((part) => (
            <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid ({part.method}):</span>
              <span>₹ {Number(part.amount || 0).toFixed(2)}</span>
            </div>
          ))
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Paid ({invoice.payment_method || 'UPI'}):</span>
            <span>₹ {roundedTotal.toFixed(2)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1px' }}>
          <span>Change Due:</span>
          <span>₹ 0.00</span>
        </div>
      </div>

      {/* Loyalty and Hospitality Note (Centered) */}
      <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: '1px dashed #000', textAlign: 'center', fontSize: '9.5px', color: '#000', lineHeight: 1.25 }}>
        <div style={{ fontWeight: 800, color: '#000' }}>
          👑 +{invoice.royalty_points_earned || 0} Loyalty Points Earned!
        </div>
        <div style={{ marginTop: '1px', color: '#000' }}>
          Thank You! Visit Again — Choco D&apos;or
        </div>
        <div style={{ fontSize: '8.5px', color: '#000', marginTop: '2px' }}>
          Helpline: {storePhone}
        </div>
      </div>
    </div>
  )

  return (
      <div className="cart-drawer-overlay">
        <div className="product-modal" style={{ maxWidth: '440px', padding: '40px', textAlign: 'center', background: '#FFFFFF', borderRadius: '20px' }}>
          Loading bill details...
        </div>
      </div>
    )
  }

  if (!invoiceData || !invoiceData.invoice) {
    const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableOrTokenLabel = invoice.table_or_token_no || ''
  const showKot = printLayout === 'thermal' && Boolean(printerCfg.printKotFirst)
  const billCopies =
    printLayout === 'thermal' && printerCfg.printMerchantCopy
      ? ['CUSTOMER COPY', 'MERCHANT COPY']
      : [null]

  const renderBillCopy = (copyLabel, idx) => (
    <div
      key={copyLabel || idx}
      className="thermal-ticket"
      style={{
        width: '100%',
        marginTop: idx > 0 || showKot ? '14px' : '0',
        paddingTop: idx > 0 || showKot ? '12px' : '0',
        borderTop: idx > 0 || showKot ? '2px dashed rgba(61,37,30,0.28)' : 'none',
      }}
    >
      {/* Header Section (Centered) */}
      <div style={{ textAlign: 'center', marginBottom: '6px', width: '100%' }}>
        <img
          src={logoImg}
          alt="Logo"
          style={{
            width: '42px',
            height: '42px',
            margin: '0 auto 4px',
            borderRadius: '6px',
            objectFit: 'cover',
            display: 'block',
            filter: 'contrast(140%) grayscale(100%)',
          }}
        />

        <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#000' }}>
          {business.name || "Choco D'or"}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', width: '100%', margin: '2px auto 0', lineHeight: 1.2, textAlign: 'center' }}>
          {storeAddress}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', marginTop: '1px' }}>
          Ph: {storePhone}
        </div>
        {Boolean(business.enableGst) && (
          <div style={{ fontSize: '9px', color: '#000' }}>
            GSTIN: {storeGst}
          </div>
        )}
        <div style={{ fontSize: '9px', color: '#000' }}>
          FSSAI: {storeFssai}
        </div>
        <div style={{ fontWeight: 900, fontSize: '11px', marginTop: '3px', letterSpacing: '0.05em', color: '#000' }}>
          *** TAX INVOICE ***
        </div>
        {copyLabel && (
          <div style={{ fontWeight: 900, fontSize: '10px', marginTop: '2px', letterSpacing: '0.06em', color: '#000' }}>
            [ {copyLabel} ]
          </div>
        )}
      </div>

      {/* Customer & Bill Identifier Details (Justified) */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: '6px' }}>
          <span style={{ textTransform: 'uppercase' }}>{invoice.customer_name || 'WALK-IN GUEST'}</span>
          <span>{invoice.customer_mobile || ''}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span style={{ fontWeight: 800 }}>Inv: {invoice.invoice_number}</span>
          <span>{totalItemsCount} Qty</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span>
            {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
            {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontWeight: 800 }}>
            {tableOrTokenLabel ? `${tableOrTokenLabel} (${orderTypeLabel})` : orderTypeLabel}
          </span>
        </div>
      </div>

      {/* Item Table (Full 100% Width) */}
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '3px 0', fontSize: '10.5px', color: '#000' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ padding: '2px 0', textAlign: 'left', width: '46%', fontWeight: 800, color: '#000' }}>ITEM</th>
            <th style={{ padding: '2px 0', textAlign: 'center', width: '12%', fontWeight: 800, color: '#000' }}>QTY</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '18%', fontWeight: 800, color: '#000' }}>RATE</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '24%', fontWeight: 800, color: '#000' }}>AMT</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, itemIdx) => (
            <tr key={itemIdx} style={{ verticalAlign: 'top' }}>
              <td style={{ padding: '2px 2px 1px 0', wordBreak: 'break-word' }}>
                <div style={{ fontWeight: 700, color: '#000' }}>{item.product_name_snapshot || item.name}</div>
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'center', fontWeight: 700, color: '#000' }}>
                {item.quantity}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', color: '#000' }}>
                {Number(item.unit_price_snapshot || item.price || 0).toFixed(0)}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', fontWeight: 800, color: '#000' }}>
                {Number((item.unit_price_snapshot || item.price || 0) * item.quantity).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Subtotal and Tax Breakdown */}
      <div style={{ borderTop: '1px solid #000', paddingTop: '4px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
          <span>Sub Total</span>
          <span>₹ {Number(taxableSubtotal).toFixed(2)}</span>
        </div>

        {Boolean(business.enableGst) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>CGST 2.5%</span>
              <span>₹ {cgstAmount.toFixed(2)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>SGST 2.5%</span>
              <span>₹ {sgstAmount.toFixed(2)}</span>
            </div>
          </>
        )}

        {invoice.delivery_charge > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
            <span>Delivery</span>
            <span>₹ {Number(invoice.delivery_charge).toFixed(2)}</span>
          </div>
        )}

        {invoice.first_order_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Discount</span>
            <span>−₹ {Number(invoice.first_order_discount).toFixed(2)}</span>
          </div>
        )}

        {invoice.reward_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Reward Disc</span>
            <span>−₹ {Number(invoice.reward_discount).toFixed(2)}</span>
          </div>
        )}

        {/* Bill Total Rounded (Prominent) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '13px', fontWeight: 900, color: '#000' }}>
          <span>TOTAL (ROUNDED)</span>
          <span style={{ fontSize: '15px' }}>₹ {roundedTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Summary */}
      <div style={{ marginTop: '3px', paddingTop: '2px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        {invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown) ? (
          invoice.payment_breakdown.map((part) => (
            <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid ({part.method}):</span>
              <span>₹ {Number(part.amount || 0).toFixed(2)}</span>
            </div>
          ))
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Paid ({invoice.payment_method || 'UPI'}):</span>
            <span>₹ {roundedTotal.toFixed(2)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1px' }}>
          <span>Change Due:</span>
          <span>₹ 0.00</span>
        </div>
      </div>

      {/* Loyalty and Hospitality Note (Centered) */}
      <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: '1px dashed #000', textAlign: 'center', fontSize: '9.5px', color: '#000', lineHeight: 1.25 }}>
        <div style={{ fontWeight: 800, color: '#000' }}>
          👑 +{invoice.royalty_points_earned || 0} Loyalty Points Earned!
        </div>
        <div style={{ marginTop: '1px', color: '#000' }}>
          Thank You! Visit Again — Choco D&apos;or
        </div>
        <div style={{ fontSize: '8.5px', color: '#000', marginTop: '2px' }}>
          Helpline: {storePhone}
        </div>
      </div>
    </div>
  )

  return (
      <div className="cart-drawer-overlay">
        <div className="product-modal" style={{ maxWidth: '440px', padding: '40px', textAlign: 'center', background: '#FFFFFF', borderRadius: '20px' }}>
          Invoice not found.
          <button type="button" className="btn btn--outline btn--sm" style={{ marginTop: '16px' }} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    )
  }

  const { invoice, business = {} } = invoiceData

  // Calculations for CGST & SGST (5% total = 2.5% CGST + 2.5% SGST)
  const taxableSubtotal = invoice.subtotal || invoice.total_amount
  const cgstAmount = Number(((taxableSubtotal * 0.025)).toFixed(2))
  const sgstAmount = Number(((taxableSubtotal * 0.025)).toFixed(2))
  const totalWithTax = invoice.total_amount
  const roundedTotal = Math.round(totalWithTax)
  const totalItemsCount = invoice.items?.reduce((sum, i) => sum + (i.quantity || 1), 0) || 0

  const storeAddress =
    business.address ||
    'Royakottai flyover, near SBI Bank, Londenpet, Krishnagiri, Bayanapalli, Tamil Nadu 635001'
  const storePhone =
    !business.phone || business.phone === '+91 94880 54036'
      ? '+91 7200121907'
      : business.phone
  const storeGst = business.gst || '33ADEPA2229C2ZG'
  const storeFssai = business.fssai || '22418107000384'

  const orderTypeLabel = (invoice.order_type || 'DINE_IN').replace(/_/g, ' ')
  const tableOrTokenLabel = invoice.table_or_token_no || ''
  const showKot = printLayout === 'thermal' && Boolean(printerCfg.printKotFirst)
  const billCopies =
    printLayout === 'thermal' && printerCfg.printMerchantCopy
      ? ['CUSTOMER COPY', 'MERCHANT COPY']
      : [null]

  const renderBillCopy = (copyLabel, idx) => (
    <div
      key={copyLabel || idx}
      className="thermal-ticket"
      style={{
        width: '100%',
        marginTop: idx > 0 || showKot ? '14px' : '0',
        paddingTop: idx > 0 || showKot ? '12px' : '0',
        borderTop: idx > 0 || showKot ? '2px dashed rgba(61,37,30,0.28)' : 'none',
      }}
    >
      {/* Header Section (Centered) */}
      <div style={{ textAlign: 'center', marginBottom: '6px', width: '100%' }}>
        <img
          src={logoImg}
          alt="Logo"
          style={{
            width: '42px',
            height: '42px',
            margin: '0 auto 4px',
            borderRadius: '6px',
            objectFit: 'cover',
            display: 'block',
            filter: 'contrast(140%) grayscale(100%)',
          }}
        />

        <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.04em', textTransform: 'uppercase', color: '#000' }}>
          {business.name || "Choco D'or"}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', width: '100%', margin: '2px auto 0', lineHeight: 1.2, textAlign: 'center' }}>
          {storeAddress}
        </div>
        <div style={{ fontSize: '9.5px', color: '#000', marginTop: '1px' }}>
          Ph: {storePhone}
        </div>
        {Boolean(business.enableGst) && (
          <div style={{ fontSize: '9px', color: '#000' }}>
            GSTIN: {storeGst}
          </div>
        )}
        <div style={{ fontSize: '9px', color: '#000' }}>
          FSSAI: {storeFssai}
        </div>
        <div style={{ fontWeight: 900, fontSize: '11px', marginTop: '3px', letterSpacing: '0.05em', color: '#000' }}>
          *** TAX INVOICE ***
        </div>
        {copyLabel && (
          <div style={{ fontWeight: 900, fontSize: '10px', marginTop: '2px', letterSpacing: '0.06em', color: '#000' }}>
            [ {copyLabel} ]
          </div>
        )}
      </div>

      {/* Customer & Bill Identifier Details (Justified) */}
      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, gap: '6px' }}>
          <span style={{ textTransform: 'uppercase' }}>{invoice.customer_name || 'WALK-IN GUEST'}</span>
          <span>{invoice.customer_mobile || ''}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span style={{ fontWeight: 800 }}>Inv: {invoice.invoice_number}</span>
          <span>{totalItemsCount} Qty</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px', gap: '6px' }}>
          <span>
            {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
            {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ fontWeight: 800 }}>
            {tableOrTokenLabel ? `${tableOrTokenLabel} (${orderTypeLabel})` : orderTypeLabel}
          </span>
        </div>
      </div>

      {/* Item Table (Full 100% Width) */}
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '3px 0', fontSize: '10.5px', color: '#000' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ padding: '2px 0', textAlign: 'left', width: '46%', fontWeight: 800, color: '#000' }}>ITEM</th>
            <th style={{ padding: '2px 0', textAlign: 'center', width: '12%', fontWeight: 800, color: '#000' }}>QTY</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '18%', fontWeight: 800, color: '#000' }}>RATE</th>
            <th style={{ padding: '2px 0', textAlign: 'right', width: '24%', fontWeight: 800, color: '#000' }}>AMT</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items?.map((item, itemIdx) => (
            <tr key={itemIdx} style={{ verticalAlign: 'top' }}>
              <td style={{ padding: '2px 2px 1px 0', wordBreak: 'break-word' }}>
                <div style={{ fontWeight: 700, color: '#000' }}>{item.product_name_snapshot || item.name}</div>
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'center', fontWeight: 700, color: '#000' }}>
                {item.quantity}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', color: '#000' }}>
                {Number(item.unit_price_snapshot || item.price || 0).toFixed(0)}
              </td>
              <td style={{ padding: '2px 0 1px', textAlign: 'right', fontWeight: 800, color: '#000' }}>
                {Number((item.unit_price_snapshot || item.price || 0) * item.quantity).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Subtotal and Tax Breakdown */}
      <div style={{ borderTop: '1px solid #000', paddingTop: '4px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
          <span>Sub Total</span>
          <span>₹ {Number(taxableSubtotal).toFixed(2)}</span>
        </div>

        {Boolean(business.enableGst) && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>CGST 2.5%</span>
              <span>₹ {cgstAmount.toFixed(2)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000' }}>
              <span>SGST 2.5%</span>
              <span>₹ {sgstAmount.toFixed(2)}</span>
            </div>
          </>
        )}

        {invoice.delivery_charge > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px' }}>
            <span>Delivery</span>
            <span>₹ {Number(invoice.delivery_charge).toFixed(2)}</span>
          </div>
        )}

        {invoice.first_order_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Discount</span>
            <span>−₹ {Number(invoice.first_order_discount).toFixed(2)}</span>
          </div>
        )}

        {invoice.reward_discount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1px', color: '#000', fontWeight: 700 }}>
            <span>Reward Disc</span>
            <span>−₹ {Number(invoice.reward_discount).toFixed(2)}</span>
          </div>
        )}

        {/* Bill Total Rounded (Prominent) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px', paddingTop: '3px', borderTop: '1px solid #000', borderBottom: '1px solid #000', fontSize: '13px', fontWeight: 900, color: '#000' }}>
          <span>TOTAL (ROUNDED)</span>
          <span style={{ fontSize: '15px' }}>₹ {roundedTotal.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment Summary */}
      <div style={{ marginTop: '3px', paddingTop: '2px', fontSize: '10.5px', color: '#000', width: '100%' }}>
        {invoice.payment_method === 'SPLIT' && Array.isArray(invoice.payment_breakdown) ? (
          invoice.payment_breakdown.map((part) => (
            <div key={part.method} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Paid ({part.method}):</span>
              <span>₹ {Number(part.amount || 0).toFixed(2)}</span>
            </div>
          ))
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Paid ({invoice.payment_method || 'UPI'}):</span>
            <span>₹ {roundedTotal.toFixed(2)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1px' }}>
          <span>Change Due:</span>
          <span>₹ 0.00</span>
        </div>
      </div>

      {/* Loyalty and Hospitality Note (Centered) */}
      <div style={{ marginTop: '6px', paddingTop: '4px', borderTop: '1px dashed #000', textAlign: 'center', fontSize: '9.5px', color: '#000', lineHeight: 1.25 }}>
        <div style={{ fontWeight: 800, color: '#000' }}>
          👑 +{invoice.royalty_points_earned || 0} Loyalty Points Earned!
        </div>
        <div style={{ marginTop: '1px', color: '#000' }}>
          Thank You! Visit Again — Choco D&apos;or
        </div>
        <div style={{ fontSize: '8.5px', color: '#000', marginTop: '2px' }}>
          Helpline: {storePhone}
        </div>
      </div>
    </div>
  )

  return (
    <div className="cart-drawer-overlay" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px' }}>
      <div
        className="product-modal invoice-modal-shell"
        style={{
          maxWidth: printLayout === 'thermal' ? '500px' : '760px',
          width: '100%',
          padding: '0',
          background: '#FFFFFF',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '20px',
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── TOP CONTROL BAR (Always Visible & Unclipped) ─── */}
        <div
          className="no-print"
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid rgba(61,37,30,0.1)',
            background: '#FAF6F0',
            flexShrink: 0,
          }}
        >
          {/* Header Row: Title + Dedicated Big Close Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
              <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>🧾</span>
              <strong style={{ fontSize: 'clamp(0.88rem, 3.5vw, 1.02rem)', color: 'var(--cocoa-dark)', lineHeight: 1.25, wordBreak: 'break-word' }}>
                Invoice {invoice.invoice_number}
              </strong>
            </div>

            <button
              type="button"
              className="btn btn--sm"
              style={{
                background: 'rgba(186,27,27,0.1)',
                color: '#BA1B1B',
                padding: '6px 12px',
                fontSize: '11.5px',
                fontWeight: 800,
                borderRadius: 'var(--radius-pill)',
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
              }}
              onClick={onClose}
              title="Close (Esc)"
            >
              ✕ Close
            </button>
          </div>

          {/* Action Row: Layout Mode & Print Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`btn btn--sm ${printLayout === 'thermal' ? 'btn--gold' : 'btn--outline'}`}
                style={{ padding: '6px 10px', fontSize: '11px', fontWeight: 800, whiteSpace: 'nowrap' }}
                onClick={() => setPrintLayout('thermal')}
              >
                🧾 Thermal 80mm
              </button>
              <button
                type="button"
                className={`btn btn--sm ${printLayout === 'a4' ? 'btn--gold' : 'btn--outline'}`}
                style={{ padding: '6px 10px', fontSize: '11px', fontWeight: 800, whiteSpace: 'nowrap' }}
                onClick={() => setPrintLayout('a4')}
              >
                📄 A4 Format
              </button>
              <button
                type="button"
                className={`btn btn--sm ${printerConnected ? 'btn--gold' : 'btn--outline'}`}
                style={{ padding: '6px 10px', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}
                onClick={handleConnectUsbPrinter}
                title="Setup Caysn CN811-UEWB Printer (WiFi / LAN / Bluetooth / USB / iPad / Android)"
              >
                {printerConnected ? '✓ Printer Ready' : '🔌 Setup Printer'}
              </button>
            </div>

            <button
              type="button"
              className="btn btn--gold btn--sm"
              style={{ padding: '7px 14px', fontSize: '11.5px', fontWeight: 900, whiteSpace: 'nowrap', marginLeft: 'auto' }}
              onClick={handlePrint}
            >
              🖨️ Print Bill
            </button>
          </div>
        </div>

        {/* ─── SCROLLABLE PRINTABLE RECEIPT CONTENT ─── */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'auto', padding: printLayout === 'thermal' ? '14px 12px' : 'clamp(14px, 4vw, 32px)' }}>
          <div
            id="printable-invoice"
            style={{
              fontFamily: printLayout === 'thermal'
                ? "'Courier New', Courier, 'Lucida Console', monospace"
                : "Arial, Helvetica, sans-serif",
              color: '#000000',
              fontSize: printLayout === 'thermal' ? '11px' : '12px',
              lineHeight: 1.25,
              background: '#FFFFFF',
              maxWidth: printLayout === 'thermal' ? '320px' : '100%',
              width: '100%',
              margin: '0 auto',
              padding: printLayout === 'thermal' ? '4px 2px' : '20px',
              fontWeight: printLayout === 'thermal' ? 700 : 'normal',
            }}
          >
            {/* 1st Ticket: Kitchen Order Ticket (KOT) */}
            {showKot && (
              <div className="thermal-ticket" style={{ width: '100%' }}>
                <div style={{ textAlign: 'center', marginBottom: '6px' }}>
                  <div style={{ fontWeight: 900, fontSize: '14px', letterSpacing: '0.05em', color: '#000' }}>
                    KITCHEN ORDER (KOT)
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '13px', marginTop: '2px', border: '1px solid #000', padding: '3px 6px', display: 'inline-block', color: '#000' }}>
                    {tableOrTokenLabel ? `${tableOrTokenLabel} • ${orderTypeLabel}` : orderTypeLabel}
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0', fontSize: '10.5px', color: '#000' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                    <span>KOT: {invoice.kot_number || invoice.order_number || invoice.invoice_number}</span>
                    <span>Inv: {invoice.invoice_number}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                    <span>
                      {new Date(invoice.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}{' '}
                      {new Date(invoice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span style={{ fontWeight: 800 }}>{totalItemsCount} Qty</span>
                  </div>
                  {invoice.customer_name && invoice.customer_name !== 'Walk-in Guest' && (
                    <div style={{ marginTop: '2px', fontWeight: 700 }}>
                      Customer: {invoice.customer_name}
                    </div>
                  )}
                </div>

                <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', margin: '4px 0', fontSize: '11.5px', color: '#000' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #000' }}>
                      <th style={{ padding: '2px 0', textAlign: 'left', width: '20%', fontWeight: 900, color: '#000' }}>QTY</th>
                      <th style={{ padding: '2px 0', textAlign: 'left', width: '80%', fontWeight: 900, color: '#000' }}>ITEM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items?.map((item, kIdx) => {
                      const addonsText = Array.isArray(item.addons_snapshot) && item.addons_snapshot.length > 0
                        ? item.addons_snapshot.map((a) => a.name || a).filter(Boolean).join(', ')
                        : ''
                      return (
                        <tr key={kIdx} style={{ verticalAlign: 'top', borderBottom: '1px dotted #999' }}>
                          <td style={{ padding: '3px 0', fontWeight: 900, fontSize: '13px', color: '#000' }}>
                            {item.quantity}x
                          </td>
                          <td style={{ padding: '3px 0', fontWeight: 800, fontSize: '12px', color: '#000', wordBreak: 'break-word' }}>
                            <div>{item.product_name_snapshot || item.name}</div>
                            {addonsText && (
                              <div style={{ fontSize: '10px', fontWeight: 700, marginTop: '1px' }}>
                                + {addonsText}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {invoice.notes && (
                  <div style={{ borderTop: '1px dashed #000', padding: '4px 0', fontSize: '10.5px', fontWeight: 800, color: '#000' }}>
                    NOTE: {invoice.notes}
                  </div>
                )}

                <div style={{ borderTop: '1px solid #000', paddingTop: '4px', marginTop: '4px', textAlign: 'center', fontWeight: 900, fontSize: '11.5px', color: '#000' }}>
                  TOTAL ITEMS: {totalItemsCount}
                </div>
              </div>
            )}

            {/* 2nd & 3rd Tickets: Customer Copy & Merchant Copy */}
            {billCopies.map((copyLabel, idx) => renderBillCopy(copyLabel, idx))}
          </div>

          {/* Secondary Bottom Close Button for extra convenience */}
          <div className="no-print" style={{ textAlign: 'center', marginTop: '20px' }}>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              style={{ padding: '8px 24px', fontSize: '12px' }}
              onClick={onClose}
            >
              ✕ Close Preview
            </button>
          </div>
        </div>
      </div>

      <ThermalPrinterModal
        open={printerModalOpen}
        onClose={() => setPrinterModalOpen(false)}
        onConnected={() => setPrinterConnected(isPrinterConnected())}
      />
    </div>
  )
}
