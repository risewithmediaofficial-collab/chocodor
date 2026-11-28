import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Banknote,
  ChefHat,
  ClipboardList,
  CreditCard,
  FileText,
  Landmark,
  Pencil,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { formatPrice } from '../../data/content'
import InvoiceModal from '../../components/InvoiceModal'
import { isPrinterConnected, printInvoiceDirect } from '../../utils/thermalPrinter'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { PRODUCTS, CATEGORIES } from '../../data/products'

const POS_ADDONS = [
  { name: 'Extra Chocolate', price: 20 },
  { name: 'Extra Cream', price: 15 },
  { name: 'Ice Cream Scoop', price: 40 },
  { name: 'Gift Packing', price: 30 },
]

const ORDER_TYPES = [
  { value: 'DINE_IN', label: 'Dine-In', emoji: '🍽️' },
  { value: 'PICKUP', label: 'Parcel', emoji: '🛍️' },
  { value: 'DELIVERY', label: 'Delivery', emoji: '🛵' },
]

export default function AdminPOSPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState(CATEGORIES)
  const [products, setProducts] = useState(PRODUCTS)
  const [diningTables, setDiningTables] = useState([])
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [productSearch, setProductSearch] = useState('')
  const [onlyTodayMenu, setOnlyTodayMenu] = useState(true)
  const searchInputRef = useRef(null)

  // Edit Bill & Recent Bills State
  const [editingOrderId, setEditingOrderId] = useState(null)
  const [editingOrderNumber, setEditingOrderNumber] = useState('')
  const [recentBillsOpen, setRecentBillsOpen] = useState(false)
  const [recentBills, setRecentBills] = useState([])
  const [loadingRecentBills, setLoadingRecentBills] = useState(false)
  const [onlineOrdersOpen, setOnlineOrdersOpen] = useState(false)
  const [onlineOrders, setOnlineOrders] = useState([])
  const [loadingOnlineOrders, setLoadingOnlineOrders] = useState(false)

  useBodyScrollLock(
    payModalOpen ||
      recentBillsOpen ||
      onlineOrdersOpen ||
      Boolean(completedData) ||
      Boolean(pinelabsState) ||
      Boolean(activeInvoiceNumber) ||
      mobileCartOpen
  )

  // Custom Add-on Input State per item
  const [customAddonName, setCustomAddonName] = useState('')
  const [customAddonPrice, setCustomAddonPrice] = useState('')

  // Customer State
  const [customerName, setCustomerName] = useState('')
  const [customerMobile, setCustomerMobile] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isWalkInGuest, setIsWalkInGuest] = useState(true)

  // Billing Cart State
  const [cartItems, setCartItems] = useState([])
  const [expandedAddonItemId, setExpandedAddonItemId] = useState(null)
  const [orderType, setOrderType] = useState('DINE_IN')
  const [tableNo, setTableNo] = useState('Table 1')
  const [extraDiscount, setExtraDiscount] = useState(0)
  const [editingDiscount, setEditingDiscount] = useState(false)
  const [notes, setNotes] = useState('')
  const [mobileCartOpen, setMobileCartOpen] = useState(false)

  // Collect Payment Modal State (PetPooja / RestroBit style)
  const [payModalOpen, setPayModalOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [isSplitPayment, setIsSplitPayment] = useState(false)
  const [tenderedInput, setTenderedInput] = useState('')
  const [splitCash, setSplitCash] = useState('')
  const [splitUpi, setSplitUpi] = useState('')
  const [splitCard, setSplitCard] = useState('')

  // Completed Order & Print State
  const [completedData, setCompletedData] = useState(null)
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState(null)
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Pine Labs Terminal State
  const [pinelabsState, setPinelabsState] = useState(null)
  const [pinelabsPtrid, setPinelabsPtrid] = useState('')
  const [pinelabsError, setPinelabsError] = useState('')
  const [pinelabsPollRef, setPinelabsPollRef] = useState(null)

  useBodyScrollLock(Boolean(completedData || activeInvoiceNumber || payModalOpen || pinelabsState || mobileCartOpen || recentBillsOpen))

  // Load Order for Editing when ?editOrderId= is present
  const loadOrderForEdit = async (orderId) => {
    if (!orderId) return
    try {
      let res = null
      try {
        res = await apiRequest(`/admin/orders/${orderId}`, { isAdmin: true })
      } catch {
        res = await apiRequest(`/pos/orders/${orderId}`, { isAdmin: true })
      }
      const ord = res?.order
      if (!ord) return

      setEditingOrderId(ord.id)
      setEditingOrderNumber(ord.order_number)
      setOrderType(ord.order_type || 'DINE_IN')
      setTableNo(ord.table_or_token_no || 'Table 1')
      setExtraDiscount(Number(ord.extra_discount || 0))
      setNotes(ord.notes || '')
      if (ord.payment_method && ord.payment_method !== 'SPLIT') {
        setPaymentMethod(ord.payment_method)
        setIsSplitPayment(false)
      }

      if (ord.customer_mobile && ord.customer_mobile !== '9999999999') {
        setIsWalkInGuest(false)
        setCustomerName(ord.customer_name || '')
        setCustomerMobile(ord.customer_mobile || '')
        setSelectedCustomer(ord.customer_id ? { id: ord.customer_id, name: ord.customer_name, mobile: ord.customer_mobile } : null)
      } else {
        setIsWalkInGuest(true)
        setCustomerName('')
        setCustomerMobile('')
        setSelectedCustomer(null)
      }

      const mappedItems = (ord.items || []).map((it) => {
        const matchedProd = products.find((p) => p.id === it.product_id) || {}
        return {
          ...matchedProd,
          id: it.product_id,
          name: it.product_name_snapshot || matchedProd.name || 'Item',
          price: Number(it.base_unit_price_snapshot ?? matchedProd.price ?? it.unit_price_snapshot ?? 0),
          takeawayExtraCost: Number(it.takeaway_extra_snapshot ?? matchedProd.takeawayExtraCost ?? 0),
          royaltyPoints: Number(it.royalty_points_snapshot ?? matchedProd.royaltyPoints ?? 0),
          quantity: Number(it.quantity || 1),
          addons: Array.isArray(it.addons_snapshot) ? it.addons_snapshot : [],
        }
      })
      setCartItems(mappedItems)
      setRecentBillsOpen(false)
    } catch (err) {
      alert(`Unable to load bill for editing: ${err.message}`)
    }
  }

  useEffect(() => {
    const editId = searchParams.get('editOrderId')
    if (editId) {
      loadOrderForEdit(editId)
    }
  }, [searchParams])

  const loadOnlineOrders = async (showSpinner = false) => {
    if (showSpinner) setLoadingOnlineOrders(true)
    try {
      const res = await apiRequest('/admin/orders?source=ONLINE&limit=40', { isAdmin: true })
      setOnlineOrders(Array.isArray(res?.orders) ? res.orders : [])
    } catch {
      // ignore poll error
    } finally {
      if (showSpinner) setLoadingOnlineOrders(false)
    }
  }

  useEffect(() => {
    loadOnlineOrders(false)
    const timer = setInterval(() => loadOnlineOrders(false), 30000)
    return () => clearInterval(timer)
  }, [])

  const acceptOnlineOrderToKot = async (ord) => {
    try {
      await apiRequest(`/admin/orders/${ord.id}/status`, {
        method: 'PATCH',
        isAdmin: true,
        body: { status: 'PREPARING' },
      })
      await loadOnlineOrders(false)
    } catch (err) {
      alert(`Failed to send to KOT: ${err.message}`)
    }
  }

  const openRecentBillsModal = async () => {
    setRecentBillsOpen(true)
    setLoadingRecentBills(true)
    try {
      const [ordersRes, holdRes] = await Promise.all([
        apiRequest('/admin/orders', { isAdmin: true }).catch(() => ({ orders: [] })),
        apiRequest('/admin/hold-bills', { isAdmin: true }).catch(() => ({ bills: [] })),
      ])
      const held = (holdRes.bills || []).map((b) => ({ ...b, _isHold: true }))
      const recent = (ordersRes.orders || []).slice(0, 20)
      const combinedMap = new Map()
      for (const b of [...held, ...recent]) {
        if (!combinedMap.has(b.id)) combinedMap.set(b.id, b)
      }
      setRecentBills(Array.from(combinedMap.values()))
    } finally {
      setLoadingRecentBills(false)
    }
  }

  // Ctrl+/ shortcut to focus product search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Load Menu & Table Data
  useEffect(() => {
    async function loadData() {
      try {
        const prodData = await apiRequest('/products')
        if (prodData?.products?.length > 0) setProducts(prodData.products)
        if (prodData?.categories?.length > 0) setCategories(prodData.categories)
        const opsData = await apiRequest('/admin/operations', { isAdmin: true })
        setDiningTables(opsData?.tables || [])
      } catch (err) {
        console.warn('Backend unavailable, using static POS menu:', err.message)
      }
    }
    loadData()
  }, [])

  // Customer Live Search
  useEffect(() => {
    if (isWalkInGuest || !customerMobile || customerMobile.trim().length < 3) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const data = await apiRequest(`/pos/customers/search?q=${encodeURIComponent(customerMobile)}`, { isAdmin: true })
        setSearchResults(data.customers || [])
      } catch (err) {
        console.error('Customer search error:', err)
      } finally {
        setIsSearching(false)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [customerMobile, isWalkInGuest])

  const selectExistingCustomer = (c) => {
    setIsWalkInGuest(false)
    setSelectedCustomer(c)
    setCustomerName(c.name)
    setCustomerMobile(c.mobile)
    setSearchResults([])
  }

  const clearCustomer = () => {
    setIsWalkInGuest(true)
    setSelectedCustomer(null)
    setCustomerName('')
    setCustomerMobile('')
    setSearchResults([])
  }

  // Cart Manipulations
  const addToCart = (product) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === product.id)
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i))
      }
      return [...prev, { ...product, quantity: 1 }]
    })
  }

  const toggleCartAddon = (productId, addon) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id !== productId) return item
        const addons = item.addons || []
        const exists = addons.some((row) => row.name === addon.name)
        return {
          ...item,
          addons: exists ? addons.filter((row) => row.name !== addon.name) : [...addons, addon],
        }
      })
    )
  }

  const updateQty = (productId, delta) => {
    setCartItems((prev) =>
      prev
        .map((i) => (i.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    )
  }

  const removeFromCart = (productId) => {
    setCartItems((prev) => prev.filter((i) => i.id !== productId))
  }

  const clearCart = () => {
    setCartItems([])
    setNotes('')
    setExtraDiscount(0)
    setEditingDiscount(false)
    setExpandedAddonItemId(null)
    setCustomAddonName('')
    setCustomAddonPrice('')
    setEditingOrderId(null)
    setEditingOrderNumber('')
    if (searchParams.get('editOrderId')) setSearchParams({})
    setSplitCash('')
    setSplitUpi('')
    setSplitCard('')
    clearCustomer()
  }

  const addCustomAddon = (productId) => {
    const name = customAddonName.trim()
    const price = Math.max(0, Number(customAddonPrice || 0))
    if (!name) return
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id !== productId) return item
        return {
          ...item,
          addons: [...(item.addons || []), { name, price }],
        }
      })
    )
    setCustomAddonName('')
    setCustomAddonPrice('')
  }

  const getItemQty = (productId) => {
    const item = cartItems.find((i) => i.id === productId)
    return item ? item.quantity : 0
  }

  // Calculations
  const getAddonUnitTotal = (item) => (item.addons || []).reduce((sum, addon) => sum + Number(addon.price || 0), 0)
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price + getAddonUnitTotal(item)) * item.quantity, 0)
  const totalCartQty = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalRoyaltyPoints = cartItems.reduce(
    (sum, item) => sum + (item.royaltyPoints || item.royalty_points || 0) * item.quantity,
    0
  )
  const takeawayExtraTotal = orderType === 'PICKUP'
    ? cartItems.reduce((sum, item) => sum + Number(item.takeawayExtraCost || item.takeaway_extra_cost || 0) * item.quantity, 0)
    : 0
  const displaySubtotal = subtotal + takeawayExtraTotal
  const deliveryFee = orderType === 'DELIVERY' ? (displaySubtotal >= 500 ? 0 : 40) : 0
  const safeDiscount = Math.min(Math.max(Number(extraDiscount) || 0, 0), displaySubtotal + deliveryFee)
  const grandTotal = Math.max(0, displaySubtotal + deliveryFee - safeDiscount)

  const splitTotal = Number(splitCash || 0) + Number(splitUpi || 0) + Number(splitCard || 0)
  const splitBalance = Number((grandTotal - splitTotal).toFixed(2))
  const paymentBreakdown = [
    { method: 'CASH', amount: Number(splitCash || 0) },
    { method: 'UPI', amount: Number(splitUpi || 0) },
    { method: 'CARD', amount: Number(splitCard || 0) },
  ].filter((entry) => entry.amount > 0)

  const openPaymentModal = () => {
    if (cartItems.length === 0) {
      alert('Please select at least one item for the bill.')
      return
    }
    setTenderedInput(String(Math.round(grandTotal)))
    setPayModalOpen(true)
  }

  // Keypad helpers for Collect Payment Modal
  const handleKeypadPress = (key) => {
    setTenderedInput((prev) => {
      if (key === 'BACK') return prev.slice(0, -1)
      if (key === '.') return prev.includes('.') ? prev : `${prev || '0'}.`
      if (prev === '0') return key
      return `${prev}${key}`
    })
  }

  const amountPaidNum = Number(tenderedInput || 0)
  const dueOrChange = Number((amountPaidNum - grandTotal).toFixed(2))

  // Submit Order / Hold Bill / Quick Print
  const handleCheckoutBill = async ({ holdBill = false, quickPrint = false, overrideMethod = null } = {}) => {
    if (cartItems.length === 0) {
      alert('Please select at least one item for the bill.')
      return
    }

    const cleanMobile = customerMobile.replace(/\D/g, '')
    const cleanName = customerName.trim()
    if (!holdBill && isSplitPayment && Math.abs(splitBalance) > 0.01) {
      alert(`Split payment must equal bill total. Balance: ${formatPrice(splitBalance)}`)
      return
    }

    const combinedNotes = notes.trim()

    setSubmitting(true)
    try {
      const activeMethod = overrideMethod || (!holdBill && isSplitPayment ? 'SPLIT' : paymentMethod)
      const payload = {
        customerId: selectedCustomer ? selectedCustomer.id : null,
        customerName: cleanName || 'Walk-in Guest',
        customerMobile: cleanMobile || '9999999999',
        orderType,
        tableOrTokenNo: tableNo,
        items: cartItems.map((i) => ({ productId: i.id, quantity: i.quantity, addons: i.addons || [] })),
        extraDiscount: safeDiscount,
        paymentMethod: activeMethod,
        paymentBreakdown: !holdBill && isSplitPayment ? paymentBreakdown : [],
        notes: combinedNotes,
        autoComplete: !holdBill,
        holdBill,
      }

      const res = editingOrderId
        ? await apiRequest(`/pos/orders/${editingOrderId}`, {
            method: 'PUT',
            isAdmin: true,
            body: payload,
          })
        : await apiRequest('/pos/orders', {
            method: 'POST',
            isAdmin: true,
            body: payload,
          })

      const selectedTable = diningTables.find((table) => table.name === tableNo)
      if (selectedTable && orderType === 'DINE_IN') {
        await apiRequest(`/admin/operations/tables/${selectedTable.id}`, {
          method: 'PATCH',
          isAdmin: true,
          body: { status: holdBill ? 'BILL_PENDING' : 'OCCUPIED', activeOrderId: res.order?.id || '' },
        }).catch(() => {})
      }

      setPayModalOpen(false)
      setMobileCartOpen(false)
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))

      if (quickPrint && !holdBill && res.invoice?.invoice_number) {
        if (isPrinterConnected()) {
          try {
            const invData = await apiRequest(`/orders/invoice/${res.invoice.invoice_number}`)
            await printInvoiceDirect(invData)
            setCompletedData({ ...res, holdBill })
          } catch {
            setAutoPrintInvoice(true)
            setActiveInvoiceNumber(res.invoice.invoice_number)
          }
        } else {
          setAutoPrintInvoice(true)
          setActiveInvoiceNumber(res.invoice.invoice_number)
        }
      } else {
        setCompletedData({ ...res, holdBill })
      }
      clearCart()
    } catch (err) {
      alert(`POS Billing Error: ${err.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  // Pine Labs Plutus Terminal Payment Flow
  const handlePineLabsPayment = async () => {
    if (cartItems.length === 0) {
      alert('Please select at least one item before charging Pine Labs terminal.')
      return
    }
    setPayModalOpen(false)
    setPinelabsError('')
    setPinelabsState('waiting')
    setPinelabsPtrid('')
    setSubmitting(true)

    try {
      const initRes = await apiRequest('/pos/pinelabs/initiate', {
        method: 'POST',
        isAdmin: true,
        body: { amount: grandTotal, orderId: `CDR-POS-${Date.now()}` },
      })

      if (!initRes.success || !initRes.ptrid) {
        throw new Error(initRes.error || 'Pine Labs did not return a PTRID.')
      }

      const ptrid = initRes.ptrid
      setPinelabsPtrid(ptrid)

      const MAX_POLLS = 45
      let polls = 0

      const interval = setInterval(async () => {
        polls++
        if (polls > MAX_POLLS) {
          clearInterval(interval)
          setPinelabsState('failed')
          setPinelabsError('Payment timed out after 3 minutes. Please retry or use another method.')
          setSubmitting(false)
          return
        }

        try {
          const statusRes = await apiRequest(`/pos/pinelabs/status/${encodeURIComponent(ptrid)}`, { isAdmin: true })

          if (statusRes.approved) {
            clearInterval(interval)
            setPinelabsState('approved')

            setTimeout(async () => {
              try {
                const cleanMobile = isWalkInGuest ? '' : customerMobile.replace(/\D/g, '')
                const orderPayload = {
                  customerId: selectedCustomer ? selectedCustomer.id : null,
                  customerName: isWalkInGuest ? 'Walk-in Guest' : customerName.trim() || 'Walk-in Guest',
                  customerMobile: cleanMobile || '9999999999',
                  orderType,
                  tableOrTokenNo: tableNo,
                  items: cartItems.map((i) => ({ productId: i.id, quantity: i.quantity, addons: i.addons || [] })),
                  paymentMethod: 'CARD',
                  paymentBreakdown: [],
                  notes: `${notes || ''}${notes ? '\n' : ''}Pine Labs Terminal | PTRID: ${ptrid} | TxnStatus: APPROVED`,
                  autoComplete: true,
                  holdBill: false,
                }

                const res = await apiRequest('/pos/orders', { method: 'POST', isAdmin: true, body: orderPayload })

                const selectedTable = diningTables.find((t) => t.name === tableNo)
                if (selectedTable && orderType === 'DINE_IN') {
                  await apiRequest(`/admin/operations/tables/${selectedTable.id}`, {
                    method: 'PATCH',
                    isAdmin: true,
                    body: { status: 'OCCUPIED', activeOrderId: res.order?.id || '' },
                  }).catch(() => {})
                }

                setPinelabsState(null)
                setPinelabsPtrid('')
                setCompletedData({ ...res, holdBill: false })
                clearCart()
              } catch (orderErr) {
                setPinelabsState('failed')
                setPinelabsError(`Payment approved by terminal but order creation failed: ${orderErr.message}`)
              } finally {
                setSubmitting(false)
              }
            }, 1200)
          } else if (!statusRes.pending) {
            clearInterval(interval)
            setPinelabsState('failed')
            setPinelabsError(
              statusRes.responseMessage || `Transaction declined by terminal. Code: ${statusRes.responseCode || 'N/A'}`
            )
            setSubmitting(false)
          }
        } catch (pollErr) {
          console.warn('[Pine Labs] Poll error (will retry):', pollErr.message)
        }
      }, 4000)

      setPinelabsPollRef(interval)
    } catch (err) {
      setPinelabsState('failed')
      setPinelabsError(err.message || 'Failed to connect to Pine Labs.')
      setSubmitting(false)
    }
  }

  const cancelPinelabs = () => {
    if (pinelabsPollRef) clearInterval(pinelabsPollRef)
    setPinelabsState(null)
    setPinelabsPtrid('')
    setPinelabsError('')
    setPinelabsPollRef(null)
    setSubmitting(false)
  }

  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase()
    return products.filter((p) => {
      const matchCat = activeCategory === 'ALL' || p.categorySlug === activeCategory || p.category_id === activeCategory || p.categoryId === activeCategory
      const matchSearch = !q || p.name.toLowerCase().includes(q)
      const matchToday = !onlyTodayMenu || p.isAvailable
      return matchCat && matchSearch && matchToday
    })
  }, [products, activeCategory, productSearch, onlyTodayMenu])

  return (
    <div className="pos-shell">
      {/* ─── TOP POS HEADER BAR (RestroBit / PetPooja Style) ─── */}
      <div className="pos-topbar">
        <div>
          <h1 className="pos-topbar__title">Point of Sale (POS)</h1>
          <div className="pos-topbar__crumb">Dashboard &bull; POS Billing</div>
        </div>

        <div className="pos-topbar__actions">
          <button
            type="button"
            className="pos-action-pill pos-action-pill--primary"
            onClick={clearCart}
          >
            <Plus size={14} strokeWidth={2.5} /> New
          </button>
          <button
            type="button"
            className="pos-action-pill"
            onClick={openRecentBillsModal}
          >
            <Pencil size={13} strokeWidth={2.2} /> Edit / Recent Bills
          </button>
          <Link to="/admin/hold-bills" className="pos-action-pill">
            <ReceiptText size={14} strokeWidth={2.1} /> Draft / Hold Bills
          </Link>
          <button
            type="button"
            className="pos-action-pill"
            style={
              onlineOrders.some((o) => o.status === 'NEW' || o.status === 'CONFIRMED')
                ? { background: '#FFF7ED', borderColor: '#FF6B00', color: '#C2410C' }
                : undefined
            }
            onClick={() => {
              setOnlineOrdersOpen(true)
              loadOnlineOrders(true)
            }}
          >
            🌐 Online Orders ({onlineOrders.filter((o) => o.status === 'NEW' || o.status === 'CONFIRMED').length})
          </button>
          <Link to="/admin/orders" className="pos-action-pill">
            <ClipboardList size={14} strokeWidth={2.1} /> Live Orders
          </Link>
          <Link to="/admin/kot" className="pos-action-pill">
            <ChefHat size={14} strokeWidth={2.1} /> KOT Kitchen
          </Link>
          <button
            type="button"
            className={`pos-action-pill ${onlyTodayMenu ? 'pos-action-pill--active' : ''}`}
            onClick={() => setOnlyTodayMenu(!onlyTodayMenu)}
          >
            {onlyTodayMenu ? '● Live Menu' : 'All Catalogue'}
          </button>
        </div>
      </div>

      {/* ─── MAIN SPLIT WORKSPACE ─── */}
      <div className="pos-split-layout">
        {/* LEFT / CENTER: PRODUCT CATALOG */}
        <div className="pos-catalog-panel">
          {/* Search + Category Dropdown */}
          <div className="pos-filter-row">
            <div className="pos-search-wrap">
              <Search size={15} />
              <input
                ref={searchInputRef}
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search in products (Ctrl+/)"
                className="pos-search-input"
              />
            </div>

            <select
              className="pos-select"
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="ALL">All Category ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug || c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Horizontal Category Pills */}
          <div className="pos-category-bar" style={{ marginBottom: '2px' }}>
            <button
              type="button"
              className={`pos-category-chip ${activeCategory === 'ALL' ? 'pos-category-chip--active' : ''}`}
              onClick={() => setActiveCategory('ALL')}
            >
              Show All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pos-category-chip ${activeCategory === c.slug || activeCategory === c.id ? 'pos-category-chip--active' : ''}`}
                onClick={() => setActiveCategory(c.slug || c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="pos-product-grid">
            {filteredProducts.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 16px', color: '#667085', fontSize: '13px' }}>
                No products match your search or filter.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const inCartQty = getItemQty(p.id)
                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    className={`pos-product-card ${inCartQty > 0 ? 'pos-product-card--active' : ''}`}
                    onClick={() => addToCart(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        addToCart(p)
                      }
                    }}
                  >
                    <div className="pos-product-card__img-wrap">
                      <img src={p.image} alt={p.name} loading="lazy" decoding="async" />
                      {inCartQty > 0 && (
                        <span className="pos-product-card__qty-badge">{inCartQty}</span>
                      )}
                    </div>

                    <div>
                      <h4 className="pos-product-card__name">{p.name}</h4>
                      <span style={{ fontSize: '10.5px', color: '#98A2B3', fontWeight: 600 }}>
                        +{p.royaltyPoints || p.royalty_points || 0} pts
                      </span>
                    </div>

                    <div className="pos-product-card__footer">
                      <span className="pos-product-card__price">{formatPrice(p.price)}</span>
                      {inCartQty > 0 ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#FFFFFF', border: '1px solid #FED7AA', borderRadius: '999px', padding: '2px 4px' }}
                        >
                          <button
                            type="button"
                            onClick={() => updateQty(p.id, -1)}
                            style={{ width: '20px', height: '20px', borderRadius: '50%', border: 'none', background: '#F2F4F7', fontWeight: 800, cursor: 'pointer', fontSize: '12px' }}
                          >
                            −
                          </button>
                          <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#101828', minWidth: '14px', textAlign: 'center' }}>
                            {inCartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(p.id, 1)}
                            style={{ width: '20px', height: '20px', borderRadius: '50%', border: 'none', background: '#FF6B00', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer', fontSize: '12px' }}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="pos-product-card__add-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            addToCart(p)
                          }}
                          aria-label={`Add ${p.name}`}
                        >
                          <Plus size={14} strokeWidth={2.8} />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* MOBILE BACKDROP FOR CART DRAWER */}
        {mobileCartOpen && (
          <div
            className="pos-cart-drawer-backdrop"
            onClick={() => setMobileCartOpen(false)}
          />
        )}

        {/* RIGHT: ORDER / CART PANEL */}
        <aside className={`pos-cart-panel ${mobileCartOpen ? 'pos-cart-panel--open' : ''}`}>
          {/* Editing Existing Bill Banner */}
          {editingOrderId && (
            <div style={{ background: '#FFF7ED', border: '1.5px solid #FF6B00', borderRadius: '10px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#C2410C' }}>
                ✎ Editing Bill: {editingOrderNumber}
              </span>
              <button
                type="button"
                onClick={clearCart}
                style={{ background: '#FFFFFF', border: '1px solid #FED7AA', color: '#C2410C', borderRadius: '6px', padding: '3px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel Edit
              </button>
            </div>
          )}

          {/* Customer Search / Walk-in Bar */}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <div className="pos-search-wrap" style={{ flex: 1 }}>
                <Search size={14} />
                <input
                  type="tel"
                  value={customerMobile}
                  onChange={(e) => {
                    setIsWalkInGuest(false)
                    setCustomerMobile(e.target.value)
                  }}
                  placeholder="Enter 10-digit mobile..."
                  className="pos-search-input"
                  style={{ paddingTop: '8px', paddingBottom: '8px', fontSize: '12.5px' }}
                />
              </div>

              <button
                type="button"
                onClick={clearCustomer}
                title="Walk-in Guest"
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: isWalkInGuest ? '1px solid #FF6B00' : '1px solid #E4E7EC',
                  background: isWalkInGuest ? '#FFF7F2' : '#FFFFFF',
                  color: isWalkInGuest ? '#FF6B00' : '#475467',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {isWalkInGuest ? '✓ Walk-in' : 'Walk-in'}
              </button>

              <button
                type="button"
                className="pos-cart-close-mobile"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Close bill panel"
              >
                <X size={16} />
              </button>
            </div>

            {/* Autocomplete Dropdown */}
            {searchResults.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  zIndex: 120,
                  background: '#FFFFFF',
                  borderRadius: '10px',
                  boxShadow: '0 12px 28px rgba(16, 24, 40, 0.16)',
                  border: '1px solid #EAECF0',
                  marginTop: '4px',
                  maxHeight: '170px',
                  overflowY: 'auto',
                }}
              >
                {searchResults.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => selectExistingCustomer(c)}
                    style={{ padding: '9px 12px', borderBottom: '1px solid #F2F4F7', cursor: 'pointer', fontSize: '12px' }}
                  >
                    <strong style={{ color: '#101828' }}>{c.name}</strong> &bull; {c.mobile}
                    <span style={{ color: '#FF6B00', fontWeight: 700, marginLeft: '6px' }}>
                      {c.royalty_id} ({c.current_points || 0} pts)
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Selected or New Customer Name Field (Always visible for quick billing) */}
            <div style={{ marginTop: '6px', display: 'flex', gap: '6px', alignItems: 'center' }}>
              {selectedCustomer ? (
                <div style={{ flex: 1, background: '#ECFDF3', color: '#15803D', padding: '5px 10px', borderRadius: '8px', fontSize: '11.5px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <UserCheck size={13} /> {selectedCustomer.name} ({selectedCustomer.current_points || 0} pts)
                  </span>
                  <button type="button" onClick={clearCustomer} style={{ background: 'none', border: 'none', color: '#15803D', cursor: 'pointer', fontWeight: 800 }}>✕</button>
                </div>
              ) : (
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setIsWalkInGuest(false)
                    setCustomerName(e.target.value)
                  }}
                  placeholder={isSearching ? 'Searching...' : 'Customer Name (optional for Walk-in)'}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '10px', border: '1px solid #E4E7EC', fontSize: '12.5px', background: '#F9FAFB', color: '#101828', outline: 'none' }}
                />
              )}
            </div>
          </div>

          {/* Big Visual Tap Buttons: Dine-In | Parcel | Delivery */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              {ORDER_TYPES.map((t) => {
                const active = orderType === t.value
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setOrderType(t.value)
                      if (t.value === 'DINE_IN') {
                        if (!tableNo || tableNo.startsWith('Token')) setTableNo(diningTables[0]?.name || 'Table 1')
                      } else if (t.value === 'PICKUP') {
                        if (!tableNo || tableNo.startsWith('Table')) setTableNo('Token #1')
                      } else if (t.value === 'DELIVERY') {
                        if (tableNo.startsWith('Table') || tableNo.startsWith('Token')) setTableNo('')
                      }
                    }}
                    style={{
                      minHeight: '44px',
                      padding: '8px 6px',
                      borderRadius: '10px',
                      border: active ? '1.5px solid #FF6B00' : '1.5px solid #EAECF0',
                      background: active ? '#FF6B00' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#101828',
                      fontSize: '12.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      boxShadow: active ? '0 3px 10px rgba(255, 107, 0, 0.25)' : 'none',
                      transition: 'all 0.14s ease',
                    }}
                  >
                    <span style={{ fontSize: '15px', lineHeight: 1 }}>{t.emoji}</span>
                    <span>{t.label}</span>
                  </button>
                )
              })}
            </div>

            {orderType === 'DINE_IN' ? (
              diningTables.length > 0 ? (
                <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px', WebkitOverflowScrolling: 'touch' }}>
                  {diningTables.map((t) => {
                    const active = tableNo === t.name
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTableNo(t.name)}
                        style={{
                          flexShrink: 0,
                          padding: '7px 12px',
                          borderRadius: '9px',
                          border: active ? '1.5px solid #0F172A' : '1px solid #E4E7EC',
                          background: active ? '#0F172A' : '#F9FAFB',
                          color: active ? '#FFFFFF' : '#344054',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: t.status === 'EMPTY' ? '#16A34A' : '#F59E0B' }} />
                        {t.name}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', overflowX: 'auto', paddingBottom: '2px' }}>
                  {['Table 1', 'Table 2', 'Table 3', 'Table 4'].map((tName) => {
                    const active = tableNo === tName
                    return (
                      <button
                        key={tName}
                        type="button"
                        onClick={() => setTableNo(tName)}
                        style={{
                          flexShrink: 0,
                          padding: '7px 11px',
                          borderRadius: '9px',
                          border: active ? '1.5px solid #0F172A' : '1px solid #E4E7EC',
                          background: active ? '#0F172A' : '#F9FAFB',
                          color: active ? '#FFFFFF' : '#344054',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {tName}
                      </button>
                    )
                  })}
                </div>
              )
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#F9FAFB', border: '1px solid #E4E7EC', borderRadius: '10px', padding: '6px 10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#475467', whiteSpace: 'nowrap' }}>
                  {orderType === 'PICKUP' ? 'Parcel Token:' : 'Delivery Note:'}
                </span>
                <input
                  type="text"
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                  placeholder={orderType === 'PICKUP' ? 'Token #1' : 'Address / Phone'}
                  style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontSize: '12.5px', fontWeight: 700, color: '#101828', outline: 'none' }}
                />
              </div>
            )}
          </div>

          {/* Order Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '2px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShoppingBag size={16} color="#101828" />
              <strong style={{ fontSize: '14px', color: '#101828' }}>Current Order</strong>
              {totalRoyaltyPoints > 0 && (
                <span style={{ background: '#FFF7ED', color: '#C2410C', padding: '2px 7px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700 }}>
                  +{totalRoyaltyPoints} pts
                </span>
              )}
            </div>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                style={{ background: 'none', border: 'none', color: '#EF4444', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                Clear
              </button>
            )}
          </div>

          {/* Scrollable Cart Items */}
          <div className="pos-cart-items-list">
            {cartItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 12px', color: '#98A2B3', fontSize: '12.5px' }}>
                <ShoppingBag size={28} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
                <div>Tap any product card to add items</div>
              </div>
            ) : (
              cartItems.map((item) => {
                const unitPrice = item.price + getAddonUnitTotal(item) + (orderType === 'PICKUP' ? Number(item.takeawayExtraCost || item.takeaway_extra_cost || 0) : 0)
                const lineTotal = unitPrice * item.quantity
                const showAddons = expandedAddonItemId === item.id

                return (
                  <div key={item.id} className="pos-cart-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#101828', lineHeight: 1.25 }}>
                        {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        style={{ width: '24px', height: '24px', borderRadius: '50%', border: 'none', background: '#FEF2F2', color: '#EF4444', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div style={{ fontSize: '12px', color: '#667085', fontWeight: 600 }}>
                      <span style={{ color: '#FF6B00', fontWeight: 700 }}>{formatPrice(unitPrice)}</span> &times; {item.quantity} = <strong style={{ color: '#101828' }}>{formatPrice(lineTotal)}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
                      <div className="pos-cart-stepper">
                        <button type="button" className="pos-stepper-btn" onClick={() => updateQty(item.id, -1)}>−</button>
                        <span style={{ fontSize: '12.5px', fontWeight: 700, minWidth: '16px', textAlign: 'center', color: '#101828' }}>{item.quantity}</span>
                        <button type="button" className="pos-stepper-btn pos-stepper-btn--plus" onClick={() => updateQty(item.id, 1)}>+</button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedAddonItemId(showAddons ? null : item.id)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '7px',
                          border: '1px solid #EAECF0',
                          background: (item.addons || []).length > 0 ? '#FFF7F2' : '#F9FAFB',
                          color: (item.addons || []).length > 0 ? '#FF6B00' : '#475467',
                          fontSize: '11px',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        <FileText size={11} /> {(item.addons || []).length > 0 ? `Addons (${item.addons.length})` : 'Add Notes'}
                      </button>
                    </div>

                    {showAddons && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', paddingTop: '7px', borderTop: '1px dashed #EAECF0' }}>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {POS_ADDONS.map((addon) => {
                            const active = (item.addons || []).some((row) => row.name === addon.name)
                            return (
                              <button
                                key={addon.name}
                                type="button"
                                onClick={() => toggleCartAddon(item.id, addon)}
                                style={{
                                  padding: '3px 7px',
                                  borderRadius: '999px',
                                  border: active ? '1px solid #16A34A' : '1px solid #E4E7EC',
                                  background: active ? '#ECFDF3' : '#FFFFFF',
                                  color: active ? '#15803D' : '#475467',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                {addon.name} +{formatPrice(addon.price)}
                              </button>
                            )
                          })}
                          {/* Custom Addons Already Added */}
                          {(item.addons || [])
                            .filter((a) => !POS_ADDONS.some((p) => p.name === a.name))
                            .map((custom, idx) => (
                              <button
                                key={`${custom.name}-${idx}`}
                                type="button"
                                onClick={() => toggleCartAddon(item.id, custom)}
                                style={{
                                  padding: '3px 7px',
                                  borderRadius: '999px',
                                  border: '1px solid #FF6B00',
                                  background: '#FFF7F2',
                                  color: '#C2410C',
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                {custom.name} +{formatPrice(custom.price)} ✕
                              </button>
                            ))}
                        </div>

                        {/* Custom Add-on Inline Input */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 68px auto', gap: '4px' }}>
                          <input
                            type="text"
                            value={customAddonName}
                            onChange={(e) => setCustomAddonName(e.target.value)}
                            placeholder="Custom add-on (e.g. Nuts)"
                            style={{ minWidth: 0, padding: '5px 7px', borderRadius: '6px', border: '1px solid #E4E7EC', fontSize: '11px' }}
                          />
                          <input
                            type="number"
                            min="0"
                            value={customAddonPrice}
                            onChange={(e) => setCustomAddonPrice(e.target.value)}
                            placeholder="₹ Price"
                            style={{ padding: '5px 6px', borderRadius: '6px', border: '1px solid #E4E7EC', fontSize: '11px' }}
                          />
                          <button
                            type="button"
                            onClick={() => addCustomAddon(item.id)}
                            style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F172A', color: '#FFFFFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Summary Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', paddingTop: '8px', borderTop: '1px solid #EAECF0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
              <span>Sub total :</span>
              <strong style={{ color: '#101828' }}>{formatPrice(subtotal)}</strong>
            </div>

            {takeawayExtraTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803D' }}>
                <span>Parcel extra :</span>
                <strong>{formatPrice(takeawayExtraTotal)}</strong>
              </div>
            )}

            {deliveryFee > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                <span>Delivery fee :</span>
                <strong>{formatPrice(deliveryFee)}</strong>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#475467' }}>
              <span>Extra Discount :</span>
              {editingDiscount ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="number"
                    min="0"
                    value={extraDiscount}
                    onChange={(e) => setExtraDiscount(e.target.value)}
                    style={{ width: '68px', padding: '3px 6px', borderRadius: '6px', border: '1px solid #FF6B00', fontSize: '12px', textAlign: 'right' }}
                    autoFocus
                    onBlur={() => setEditingDiscount(false)}
                    onKeyDown={(e) => e.key === 'Enter' && setEditingDiscount(false)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingDiscount(true)}
                  style={{ background: 'none', border: 'none', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: safeDiscount > 0 ? '#16A34A' : '#101828', fontWeight: 700, fontSize: '12.5px' }}
                >
                  <Pencil size={11} color="#667085" />
                  {safeDiscount > 0 ? `-${formatPrice(safeDiscount)}` : formatPrice(0)}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, color: '#101828', paddingTop: '6px', borderTop: '1px dashed #E4E7EC' }}>
              <span>Total :</span>
              <span>{formatPrice(grandTotal)}</span>
            </div>
          </div>

          {/* 4-Button PetPooja / RestroBit Action Grid */}
          <div className="pos-action-grid">
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--navy"
              onClick={() => handleCheckoutBill({ holdBill: true })}
            >
              <ChefHat size={14} /> KOT &amp; Print
            </button>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--outline"
              onClick={() => handleCheckoutBill({ holdBill: true })}
            >
              <FileText size={14} /> Draft
            </button>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--orange"
              onClick={openPaymentModal}
            >
              <Wallet size={14} /> Bill &amp; Payment
            </button>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--green"
              onClick={() => handleCheckoutBill({ holdBill: false, quickPrint: true })}
            >
              <Printer size={14} /> Bill &amp; Print
            </button>
          </div>
        </aside>
      </div>

      {/* ─── MOBILE STICKY BOTTOM BAR (< 1024px) ─── */}
      <div className="pos-mobile-bar">
        <div onClick={() => setMobileCartOpen(true)} style={{ cursor: 'pointer', minWidth: 0 }}>
          <div style={{ fontSize: '11.5px', color: '#667085', fontWeight: 700 }}>
            {totalCartQty} {totalCartQty === 1 ? 'Item' : 'Items'} &bull; {orderType === 'DINE_IN' ? tableNo : orderType === 'PICKUP' ? 'Parcel' : 'Delivery'}
          </div>
          <div style={{ fontSize: '17px', fontWeight: 800, color: '#101828' }}>
            {formatPrice(grandTotal)}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="pos-btn pos-btn--outline"
            style={{ padding: '9px 14px' }}
            onClick={() => setMobileCartOpen(true)}
          >
            View Bill
          </button>
          <button
            type="button"
            disabled={cartItems.length === 0 || submitting}
            className="pos-btn pos-btn--orange"
            style={{ padding: '9px 16px' }}
            onClick={openPaymentModal}
          >
            Pay &rarr;
          </button>
        </div>
      </div>

      {/* ─── COLLECT PAYMENT MODAL (Matching Image 2) ─── */}
      {payModalOpen && (
        <div className="pos-pay-overlay" onClick={() => setPayModalOpen(false)}>
          <div className="pos-pay-modal" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={20} color="#101828" />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                  Collect Payment
                </h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', color: '#667085', fontWeight: 600 }}>
                  {orderType === 'DINE_IN' ? tableNo : orderType}
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#FF6B00' }}>
                  {formatPrice(grandTotal)}
                </div>
              </div>
            </div>

            {/* Customer Mobile & Name inside Collect Payment Modal */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '8px', marginBottom: '12px' }}>
              <input
                type="tel"
                value={customerMobile}
                onChange={(e) => {
                  setIsWalkInGuest(false)
                  setCustomerMobile(e.target.value)
                }}
                placeholder="Customer Mobile (10-digit)"
                style={{ width: '100%', minWidth: 0, padding: '8px 10px', borderRadius: '10px', border: '1px solid #E4E7EC', fontSize: '12px', background: '#F9FAFB', color: '#101828', outline: 'none' }}
              />
              <input
                type="text"
                value={customerName}
                onChange={(e) => {
                  setIsWalkInGuest(false)
                  setCustomerName(e.target.value)
                }}
                placeholder="Customer Name"
                style={{ width: '100%', minWidth: 0, padding: '8px 10px', borderRadius: '10px', border: '1px solid #E4E7EC', fontSize: '12px', background: '#F9FAFB', color: '#101828', outline: 'none' }}
              />
            </div>

            {/* Full Payment | Split Bill Tabs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '14px' }}>
              <button
                type="button"
                onClick={() => setIsSplitPayment(false)}
                className="pos-btn"
                style={{
                  background: !isSplitPayment ? '#FF6B00' : '#F2F4F7',
                  color: !isSplitPayment ? '#FFFFFF' : '#344054',
                }}
              >
                Full Payment
              </button>
              <button
                type="button"
                onClick={() => setIsSplitPayment(true)}
                className="pos-btn"
                style={{
                  background: isSplitPayment ? '#0F172A' : '#F2F4F7',
                  color: isSplitPayment ? '#FFFFFF' : '#344054',
                }}
              >
                Split Bill
              </button>
            </div>

            {!isSplitPayment ? (
              <>
                {/* 4 Payment Method Cards */}
                <div className="pos-pay-methods">
                  {[
                    { id: 'CASH', label: 'Cash', icon: Banknote },
                    { id: 'CARD', label: 'Card', icon: CreditCard },
                    { id: 'UPI', label: 'UPI', icon: QrCode },
                    { id: 'PINE_LABS', label: 'Pine Labs', icon: Landmark },
                  ].map((m) => {
                    const Icon = m.icon
                    const active = paymentMethod === m.id
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`pos-pay-method-btn ${active ? 'pos-pay-method-btn--active' : ''}`}
                      >
                        <Icon size={18} strokeWidth={2} />
                        <span>{m.label}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Tendered Amount Box */}
                <div
                  style={{
                    border: '1.5px solid #E4E7EC',
                    borderRadius: '12px',
                    padding: '10px 14px',
                    textAlign: 'center',
                    fontSize: '1.35rem',
                    fontWeight: 800,
                    color: '#101828',
                    background: '#F9FAFB',
                    marginBottom: '12px',
                  }}
                >
                  ₹ {tenderedInput || '0'}
                </div>

                {/* Summary Details */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                    <span>Total Bill</span>
                    <strong style={{ color: '#101828' }}>{formatPrice(grandTotal)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                    <span>Amount Paid:</span>
                    <strong style={{ color: '#101828' }}>{formatPrice(amountPaidNum)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: dueOrChange >= 0 ? '#16A34A' : '#DC2626', fontWeight: 700 }}>
                    <span>{dueOrChange >= 0 ? 'Change Return' : 'Due Amount'}</span>
                    <span>{formatPrice(Math.abs(dueOrChange))}</span>
                  </div>
                </div>

                {/* Quick Cash Denominations */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {[
                    { label: 'Exact', val: Math.round(grandTotal) },
                    { label: '₹100', val: 100 },
                    { label: '₹200', val: 200 },
                    { label: '₹500', val: 500 },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setTenderedInput(String(chip.val))}
                      style={{
                        padding: '7px 4px',
                        borderRadius: '8px',
                        border: '1px solid #EAECF0',
                        background: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#344054',
                        cursor: 'pointer',
                      }}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Numeric Keypad */}
                <div className="pos-keypad">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="pos-keypad-btn"
                      onClick={() => handleKeypadPress(k)}
                    >
                      {k === 'BACK' ? '⌫' : k}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              /* Split Bill Mode */
              <div style={{ background: '#F9FAFB', borderRadius: '12px', padding: '14px', border: '1px solid #EAECF0', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {[
                    ['Cash (₹)', splitCash, setSplitCash],
                    ['UPI (₹)', splitUpi, setSplitUpi],
                    ['Card (₹)', splitCard, setSplitCard],
                  ].map(([label, value, setter]) => (
                    <label key={label} style={{ fontSize: '11.5px', fontWeight: 700, color: '#344054' }}>
                      {label}
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={value}
                        onChange={(e) => setter(e.target.value)}
                        placeholder="0"
                        style={{ width: '100%', marginTop: '4px', padding: '9px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '13px', fontWeight: 700 }}
                      />
                    </label>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', fontWeight: 700, color: Math.abs(splitBalance) < 0.01 ? '#16A34A' : '#DC2626' }}>
                  <span>Split: {formatPrice(splitTotal)} | Balance: {formatPrice(splitBalance)}</span>
                  <button
                    type="button"
                    className="pos-action-pill"
                    style={{ padding: '5px 10px', fontSize: '11px' }}
                    onClick={() => setSplitCash(Math.max(0, splitBalance + Number(splitCash || 0)).toFixed(0))}
                  >
                    Fill Cash
                  </button>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '10px', marginTop: '16px' }}>
              <button
                type="button"
                className="pos-btn pos-btn--outline"
                onClick={() => setPayModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                className="pos-btn pos-btn--orange"
                onClick={() => {
                  if (!isSplitPayment && paymentMethod === 'PINE_LABS') {
                    handlePineLabsPayment()
                  } else {
                    handleCheckoutBill({ holdBill: false })
                  }
                }}
              >
                {submitting ? 'Processing...' : !isSplitPayment && paymentMethod === 'PINE_LABS' ? 'Charge Pine Labs' : 'Complete Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── PINE LABS TERMINAL WAITING MODAL ─── */}
      {pinelabsState && (
        <div className="cart-drawer-overlay" style={{ backdropFilter: 'blur(6px)' }}>
          <div
            className="product-modal"
            style={{
              maxWidth: '420px',
              padding: '32px 26px',
              textAlign: 'center',
              background: pinelabsState === 'approved'
                ? 'linear-gradient(135deg, #E8F7EE, #FFFFFF)'
                : pinelabsState === 'failed'
                ? 'linear-gradient(135deg, #FEE8E8, #FFFFFF)'
                : '#FFFFFF',
              border: pinelabsState === 'approved'
                ? '2px solid #16A34A'
                : pinelabsState === 'failed'
                ? '2px solid #DC2626'
                : '2px solid #005BAA',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: '3.2rem', marginBottom: '10px', lineHeight: 1 }}>
              {pinelabsState === 'approved' ? '✅' : pinelabsState === 'failed' ? '❌' : '🏦'}
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: pinelabsState === 'approved' ? '#16A34A' : pinelabsState === 'failed' ? '#DC2626' : '#005BAA', marginBottom: '6px' }}>
              {pinelabsState === 'approved' ? 'Payment Approved!' : pinelabsState === 'failed' ? 'Payment Failed' : 'Waiting for Terminal...'}
            </h2>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#101828', marginBottom: '14px' }}>
              {formatPrice(grandTotal)}
            </div>

            {pinelabsState === 'waiting' && (
              <>
                <div style={{ background: '#EEF4FB', borderRadius: '12px', padding: '12px 14px', marginBottom: '14px', textAlign: 'left', fontSize: '13px', lineHeight: 1.6, color: '#003F7D' }}>
                  <strong>Ask the customer to:</strong>
                  <ol style={{ margin: '4px 0 0 16px', padding: 0 }}>
                    <li>Look at the Pine Labs terminal</li>
                    <li>Tap, swipe, or insert their card</li>
                    <li>Enter PIN if prompted</li>
                  </ol>
                </div>
                {pinelabsPtrid && (
                  <div style={{ background: '#F5F5F5', borderRadius: '8px', padding: '7px 10px', marginBottom: '12px', fontSize: '11px', color: '#666', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    <strong>PTRID:</strong> {pinelabsPtrid}
                  </div>
                )}
                <button type="button" onClick={cancelPinelabs} className="pos-btn pos-btn--outline" style={{ width: '100%', color: '#DC2626', borderColor: '#FCA5A5' }}>
                  ✕ Cancel &amp; Use Another Method
                </button>
              </>
            )}

            {pinelabsState === 'approved' && (
              <div style={{ background: '#ECFDF3', borderRadius: '12px', padding: '12px', color: '#15803D', fontWeight: 700, fontSize: '13px' }}>
                Terminal approved! Creating order record...
              </div>
            )}

            {pinelabsState === 'failed' && (
              <>
                <div style={{ background: '#FEF2F2', borderRadius: '12px', padding: '12px', color: '#DC2626', fontSize: '13px', marginBottom: '12px', textAlign: 'left' }}>
                  <strong>Error:</strong> {pinelabsError || 'Transaction failed.'}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="pos-btn pos-btn--navy"
                    style={{ flex: 1 }}
                    onClick={() => {
                      cancelPinelabs()
                      setTimeout(() => handlePineLabsPayment(), 100)
                    }}
                  >
                    Retry Pine Labs
                  </button>
                  <button
                    type="button"
                    className="pos-btn pos-btn--outline"
                    style={{ flex: 1 }}
                    onClick={() => {
                      cancelPinelabs()
                      setPaymentMethod('CASH')
                      setPayModalOpen(true)
                    }}
                  >
                    Switch to Cash
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ─── SUCCESS & ACCOUNT ACTIVATION MODAL ─── */}
      {completedData && (
        <div className="cart-drawer-overlay" onClick={() => setCompletedData(null)}>
          <div className="product-modal" style={{ maxWidth: '420px', padding: '26px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <span style={{ fontSize: '2.3rem', display: 'block', marginBottom: '6px' }}>🎉</span>
            <span className="section-label">{completedData.holdBill ? 'BILL HELD & SENT TO KOT' : 'BILL SETTLED'}</span>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#101828', margin: '4px 0 12px' }}>
              {completedData.holdBill ? `KOT ${completedData.kot?.kot_number || ''}` : `Invoice ${completedData.invoice?.invoice_number}`}
            </h2>

            <div style={{ background: '#F8F9FB', border: '1px solid #EAECF0', padding: '12px', borderRadius: '12px', marginBottom: '14px', fontSize: '13px', textAlign: 'left' }}>
              <div><strong>Customer:</strong> {completedData.customer?.name || customerName || 'Walk-in Guest'}</div>
              <div><strong>Mobile:</strong> {completedData.customer?.mobile || customerMobile || '—'}</div>
              <div style={{ color: '#15803D', fontWeight: 700, marginTop: '4px' }}>
                👑 Earned +{completedData.invoice?.royalty_points_earned || 0} Royalty Points
              </div>
            </div>

            {completedData.customer?.mobile && completedData.customer.mobile !== '9999999999' && (
              <div style={{ background: '#ECFDF3', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '10px 12px', marginBottom: '14px', fontSize: '12.5px', textAlign: 'left', color: '#15803D' }}>
                <strong>Account Login:</strong> {completedData.customer.mobile} (Password: {completedData.customer.mobile})
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                disabled={completedData.holdBill}
                className="pos-btn pos-btn--green"
                onClick={async () => {
                  const invNo = completedData.invoice.invoice_number
                  if (isPrinterConnected()) {
                    try {
                      const invData = await apiRequest(`/orders/invoice/${invNo}`)
                      await printInvoiceDirect(invData)
                      setCompletedData(null)
                      return
                    } catch {
                      // fallback to modal print
                    }
                  }
                  setAutoPrintInvoice(true)
                  setActiveInvoiceNumber(invNo)
                  setCompletedData(null)
                }}
              >
                <Printer size={14} /> Print Receipt
              </button>
              <button
                type="button"
                className="pos-btn pos-btn--orange"
                onClick={() => setCompletedData(null)}
              >
                + Next POS Bill
              </button>
            </div>
            {completedData.order?.id && (
              <button
                type="button"
                className="pos-btn pos-btn--outline"
                style={{ width: '100%', marginTop: '8px' }}
                onClick={() => {
                  const idToEdit = completedData.order.id
                  setCompletedData(null)
                  loadOrderForEdit(idToEdit)
                }}
              >
                <Pencil size={13} /> Edit This Bill
              </button>
            )}
          </div>
        </div>
      )}

      {/* ─── RECENT & HOLD BILLS QUICK EDIT MODAL ─── */}
      {recentBillsOpen && (
        <div className="pos-pay-overlay" onClick={() => setRecentBillsOpen(false)}>
          <div className="pos-pay-modal" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                Edit Recent or Hold Bills
              </h3>
              <button type="button" onClick={() => setRecentBillsOpen(false)} style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            {loadingRecentBills ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>Loading bills...</div>
            ) : recentBills.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>No recent or hold bills found.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '62vh', overflowY: 'auto' }}>
                {recentBills.map((bill) => (
                  <div
                    key={bill.id}
                    style={{
                      border: '1px solid #EAECF0',
                      borderRadius: '12px',
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      background: bill._isHold || bill.payment_status === 'PENDING' ? '#FFF7ED' : '#FFFFFF',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13px', color: '#101828' }}>{bill.order_number}</strong>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: bill.payment_status === 'PAID' ? '#ECFDF3' : '#FEF3C7', color: bill.payment_status === 'PAID' ? '#15803D' : '#B45309' }}>
                          {bill.payment_status === 'PAID' ? 'PAID' : 'HOLD / UNPAID'}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#667085', marginTop: '2px' }}>
                        {bill.customer_name} &bull; {bill.order_type === 'PICKUP' ? 'Parcel' : bill.order_type} &bull; <strong style={{ color: '#101828' }}>{formatPrice(bill.total_amount)}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="pos-action-pill pos-action-pill--primary"
                      style={{ padding: '6px 12px', fontSize: '12px' }}
                      onClick={() => loadOrderForEdit(bill.id)}
                    >
                      <Pencil size={12} /> Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online Web Orders Modal */}
      {onlineOrdersOpen && (
        <div className="cart-drawer-overlay" onClick={() => setOnlineOrdersOpen(false)} style={{ alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(100%, 620px)', background: '#FFFFFF', borderRadius: '20px', padding: '20px', boxShadow: '0 24px 54px rgba(15, 23, 42, 0.2)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                  🌐 Online Web Orders
                </h3>
                <div style={{ fontSize: '12px', color: '#667085' }}>
                  Accept customer web orders and send directly to Kitchen KOT
                </div>
              </div>
              <button type="button" onClick={() => setOnlineOrdersOpen(false)} style={{ background: '#F2F4F7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            {loadingOnlineOrders ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>Loading online orders...</div>
            ) : onlineOrders.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#667085', fontSize: '13px' }}>No online web orders yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '62vh', overflowY: 'auto' }}>
                {onlineOrders.map((ord) => {
                  const needsAccept = ord.status === 'NEW' || ord.status === 'CONFIRMED'
                  return (
                    <div
                      key={ord.id}
                      style={{
                        border: needsAccept ? '1.5px solid #FF6B00' : '1px solid #EAECF0',
                        borderRadius: '14px',
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        background: needsAccept ? '#FFF7ED' : '#FFFFFF',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '13.5px', color: '#101828' }}>{ord.order_number}</strong>
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: needsAccept ? '#FEF3C7' : '#ECFDF3', color: needsAccept ? '#B45309' : '#15803D' }}>
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#4F46E5' }}>
                            {ord.order_type}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#475467', marginTop: '3px' }}>
                          {ord.customer_name} ({ord.customer_mobile}) &bull; <strong style={{ color: '#101828' }}>{formatPrice(ord.total_amount)}</strong> ({ord.payment_status})
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#667085', marginTop: '3px' }}>
                          {ord.items?.map((i) => `${i.quantity}× ${i.product_name_snapshot}`).join(', ')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {needsAccept ? (
                          <button
                            type="button"
                            className="pos-btn pos-btn--green"
                            style={{ padding: '7px 12px', fontSize: '12px' }}
                            onClick={() => acceptOnlineOrderToKot(ord)}
                          >
                            ✓ Accept &amp; Send to KOT
                          </button>
                        ) : (
                          <Link
                            to="/admin/kot"
                            className="pos-action-pill"
                            style={{ padding: '6px 10px', fontSize: '11.5px' }}
                            onClick={() => setOnlineOrdersOpen(false)}
                          >
                            View in KOT
                          </Link>
                        )}
                        <button
                          type="button"
                          className="pos-action-pill"
                          style={{ padding: '6px 10px', fontSize: '11.5px' }}
                          onClick={() => {
                            setOnlineOrdersOpen(false)
                            loadOrderForEdit(ord.id)
                          }}
                        >
                          <Pencil size={12} /> Edit
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invoice Printing Modal */}
      {activeInvoiceNumber && (
        <InvoiceModal
          invoiceNumber={activeInvoiceNumber}
          autoPrint={autoPrintInvoice}
          onClose={() => {
            setActiveInvoiceNumber(null)
            setAutoPrintInvoice(false)
          }}
        />
      )}
    </div>
  )
}
