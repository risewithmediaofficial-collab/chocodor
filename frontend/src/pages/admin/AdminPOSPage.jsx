import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Banknote,
  ChefHat,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileText,
  Hand,
  Landmark,
  Package,
  Pencil,
  Percent,
  Phone,
  Plus,
  Printer,
  QrCode,
  Scissors,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react'
import { apiRequest } from '../../api/client'
import { formatPrice } from '../../data/content'
const InvoiceModal = lazy(() => import('../../components/InvoiceModal'))
const ThermalPrinterModal = lazy(() => import('../../components/ThermalPrinterModal'))
import {
  getKotDeltaItems,
  isKotPrinted,
  isPrinterConnected,
  markKotPrinted,
  printInvoiceDirect,
  saveKotPrintedItems,
} from '../../utils/thermalPrinter'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import { PRODUCTS, CATEGORIES } from '../../data/products'
import { getComboItems } from '../../utils/comboItems'

const CHEESE_ADDONS = [
  { name: 'Single Cheese', price: 10 },
  { name: 'Double Cheese', price: 20 },
]

const POS_ADDONS = [
  ...CHEESE_ADDONS,
  { name: 'Nutella', price: 30 },
  { name: 'Biscoff', price: 30 },
  { name: 'Chocolate', price: 20 },
  { name: 'Kinderjoy Ball', price: 20 },
  { name: 'Ice Cream', price: 30 },
  { name: 'Choco Chips', price: 20 },
  { name: 'Nuts', price: 20 },
]

const POS_UPI_IDS = ['Q053745140@ybl', 'Q302887437@ybl']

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
  const [rejectOnlineTarget, setRejectOnlineTarget] = useState(null)
  const [rejectOnlineReason, setRejectOnlineReason] = useState('')
  const [rejectOnlineLoading, setRejectOnlineLoading] = useState(false)
  const [printerModalOpen, setPrinterModalOpen] = useState(false)
  const [printerReady, setPrinterReady] = useState(() => isPrinterConnected())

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
  const [discountPercent, setDiscountPercent] = useState(0)
  const [customDiscountEditing, setCustomDiscountEditing] = useState(false)
  const [redeemPoints, setRedeemPoints] = useState(0)
  const [editingDiscount, setEditingDiscount] = useState(false)
  const [notes, setNotes] = useState('')
  const [mobileCartOpen, setMobileCartOpen] = useState(false)
  const [showCustomerBox, setShowCustomerBox] = useState(false)
  const [showDiscountBox, setShowDiscountBox] = useState(false)
  const [showSummaryDetails, setShowSummaryDetails] = useState(true)

  // Collect Payment Modal State (PetPooja / RestroBit style)
  const [payModalOpen, setPayModalOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [isSplitPayment, setIsSplitPayment] = useState(false)
  const [splitPopupOpen, setSplitPopupOpen] = useState(false)
  const [tenderedInput, setTenderedInput] = useState('')
  const [splitCash, setSplitCash] = useState('')
  const [splitUpi, setSplitUpi] = useState('')
  const [splitCard, setSplitCard] = useState('')

  // Completed Order & Print State
  const [completedData, setCompletedData] = useState(null)
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState(null)
  const [invoicePrintMode, setInvoicePrintMode] = useState('all')
  const [kotItemsOverride, setKotItemsOverride] = useState(null)
  const [autoPrintInvoice, setAutoPrintInvoice] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Split Quantity Popup, UPI QR Modal & Kitchen Ready Notification State
  const [splitModalItem, setSplitModalItem] = useState(null)
  const [splitQtyInput, setSplitQtyInput] = useState('1')
  const [readyKotNotice, setReadyKotNotice] = useState([])
  const [expandedComboId, setExpandedComboId] = useState(null)
  const [upiQrOpen, setUpiQrOpen] = useState(false)
  const [upiQrId, setUpiQrId] = useState(POS_UPI_IDS[0])
  const [upiQrAmount, setUpiQrAmount] = useState(0)
  const [upiQrData, setUpiQrData] = useState(null)
  const [upiQrLoading, setUpiQrLoading] = useState(false)

  // Pine Labs Terminal State
  const [pinelabsState, setPinelabsState] = useState(null)
  const [pinelabsPtrid, setPinelabsPtrid] = useState('')
  const [pinelabsError, setPinelabsError] = useState('')
  const [pinelabsPollRef, setPinelabsPollRef] = useState(null)

  useBodyScrollLock(Boolean(completedData || activeInvoiceNumber || payModalOpen || pinelabsState || mobileCartOpen || recentBillsOpen || onlineOrdersOpen || splitModalItem || splitPopupOpen || upiQrOpen))

  const openUpiQrModal = async (targetAmount, preferredUpiId = upiQrId) => {
    const amt = Math.max(0, Number(targetAmount ?? grandTotal))
    if (amt <= 0) {
      alert('Add items to bill before generating UPI QR.')
      return
    }
    setUpiQrAmount(amt)
    setUpiQrId(preferredUpiId)
    setUpiQrOpen(true)
    setUpiQrLoading(true)
    try {
      const res = await apiRequest(`/pos/upi-qr?upiId=${encodeURIComponent(preferredUpiId)}&amount=${encodeURIComponent(amt.toFixed(2))}`)
      setUpiQrData(res)
    } catch (err) {
      alert(`QR generation error: ${err.message}`)
    } finally {
      setUpiQrLoading(false)
    }
  }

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
      setDiscountPercent(0)
      setCustomDiscountEditing(false)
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
        const rawName = it.product_name_snapshot || matchedProd.name || 'Item'
        const inferredItemType = rawName.includes('(Parcel)')
          ? 'PICKUP'
          : rawName.includes('(Dine-In)')
          ? 'DINE_IN'
          : ord.order_type || 'DINE_IN'
        return {
          ...matchedProd,
          id: it.product_id,
          cartKey: `${it.product_id}__${inferredItemType}`,
          itemOrderType: inferredItemType,
          name: rawName.replace(/\s*\((Parcel|Dine-In)\)\s*$/i, ''),
          price: Number(it.base_unit_price_snapshot ?? matchedProd.price ?? it.unit_price_snapshot ?? 0),
          takeawayExtraCost:
            Number(it.takeaway_extra_snapshot || 0) > 0
              ? Number(it.takeaway_extra_snapshot)
              : Number(matchedProd.takeawayExtraCost ?? matchedProd.takeaway_extra_cost ?? 0),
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

  // Keep cart item parcel charges synced once live catalogue products finish loading
  useEffect(() => {
    if (!products.length) return
    setCartItems((prev) => {
      let changed = false
      const next = prev.map((item) => {
        if (Number(item.takeawayExtraCost || item.takeaway_extra_cost || 0) > 0) return item
        const matched = products.find((p) => p.id === item.id)
        const prodExtra = Number(matched?.takeawayExtraCost ?? matched?.takeaway_extra_cost ?? 0)
        if (prodExtra > 0) {
          changed = true
          return { ...item, takeawayExtraCost: prodExtra }
        }
        return item
      })
      return changed ? next : prev
    })
  }, [products])

  useEffect(() => {
    const onLoadBill = (e) => {
      const orderId = e?.detail?.orderId
      if (orderId) loadOrderForEdit(orderId)
    }
    const onReadyKot = (e) => {
      const list = Array.isArray(e?.detail?.readyKots) ? e.detail.readyKots : []
      setReadyKotNotice(list)
    }
    window.addEventListener('chocodor:pos-load-bill', onLoadBill)
    window.addEventListener('chocodor:ready-kot-alert', onReadyKot)
    return () => {
      window.removeEventListener('chocodor:pos-load-bill', onLoadBill)
      window.removeEventListener('chocodor:ready-kot-alert', onReadyKot)
    }
  }, [products])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('chocodor:pos-active-bill', { detail: { orderId: editingOrderId || null } }))
  }, [editingOrderId])

  const loadOnlineOrders = async (showSpinner = false) => {
    if (!showSpinner && typeof navigator !== 'undefined' && navigator.onLine === false) return
    if (!showSpinner && typeof document !== 'undefined' && document.hidden) return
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
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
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
        if (prodData?.products?.length > 0) {
          setProducts([...prodData.products].sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999)))
        }
        if (prodData?.categories?.length > 0) {
          setCategories([...prodData.categories].sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999)))
        }
        const opsData = await apiRequest('/admin/operations', { isAdmin: true })
        setDiningTables(opsData?.tables || [])
      } catch (err) {
        console.warn('Backend unavailable, using static POS menu:', err.message)
      }
    }
    loadData()
  }, [])

  // Sync categories & activeCategory with AdminLayout sidebar
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('chocodor:pos-categories-sync', {
        detail: { categories, activeCategory },
      })
    )
  }, [categories, activeCategory])

  useEffect(() => {
    const onSelectCat = (e) => {
      if (e?.detail?.category !== undefined) {
        setActiveCategory(e.detail.category)
      }
    }
    window.addEventListener('chocodor:pos-select-category', onSelectCat)
    return () => window.removeEventListener('chocodor:pos-select-category', onSelectCat)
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
    setRedeemPoints(0)
    setCustomerName('')
    setCustomerMobile('')
    setSearchResults([])
  }

  // Cart Manipulations (supports per-item Dine-In / Parcel split)
  const getItemKey = (item) => item.cartKey || `${item.id}__${item.itemOrderType || orderType}`

  const addToCart = (product, initialAddon = null) => {
    const lineType = orderType === 'PICKUP' ? 'PICKUP' : orderType === 'DELIVERY' ? 'DELIVERY' : 'DINE_IN'
    const key = `${product.id}__${lineType}`
    setCartItems((prev) => {
      const existing = prev.find((i) => getItemKey(i) === key)
      if (existing) {
        return prev.map((i) => {
          if (getItemKey(i) !== key) return i
          if (initialAddon) {
            const prefix = initialAddon.name.split(':')[0]
            const nextAddons = [
              ...(i.addons || []).filter((a) => !String(a.name).startsWith(prefix)),
              initialAddon,
            ]
            return { ...i, addons: nextAddons }
          }
          return { ...i, quantity: i.quantity + 1 }
        })
      }
      return [
        ...prev,
        {
          ...product,
          cartKey: key,
          itemOrderType: lineType,
          quantity: 1,
          addons: initialAddon ? [initialAddon] : [],
        },
      ]
    })
  }

  const toggleCartAddon = (cartKey, addon) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (getItemKey(item) !== cartKey) return item
        const addons = item.addons || []
        const exists = addons.some((row) => row.name === addon.name)
        if (exists) {
          return {
            ...item,
            addons: addons.filter((row) => row.name !== addon.name),
          }
        }
        // Single Cheese & Double Cheese are mutually exclusive choices
        const filtered =
          addon.name === 'Single Cheese'
            ? addons.filter((row) => row.name !== 'Double Cheese')
            : addon.name === 'Double Cheese'
            ? addons.filter((row) => row.name !== 'Single Cheese')
            : addons
        return {
          ...item,
          addons: [...filtered, addon],
        }
      })
    )
  }

  const updateQty = (cartKey, delta) => {
    setCartItems((prev) =>
      prev
        .map((i) => (getItemKey(i) === cartKey ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    )
  }

  const updateProductTotalQty = (productId, delta) => {
    const lineType = orderType === 'PICKUP' ? 'PICKUP' : orderType === 'DELIVERY' ? 'DELIVERY' : 'DINE_IN'
    const preferredKey = `${productId}__${lineType}`
    setCartItems((prev) => {
      const target = prev.find((i) => getItemKey(i) === preferredKey) || prev.find((i) => i.id === productId)
      if (!target) return prev
      const tKey = getItemKey(target)
      return prev
        .map((i) => (getItemKey(i) === tKey ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    })
  }

  const toggleLineOrderType = (cartKey) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (getItemKey(item) !== cartKey) return item
        const currentType = item.itemOrderType || orderType || 'DINE_IN'
        const nextType = currentType === 'PICKUP' ? 'DINE_IN' : 'PICKUP'
        const nextKey = item.cartKey?.includes('__split_')
          ? `${item.id}__${nextType}__split_${item.cartKey.split('__split_')[1]}`
          : `${item.id}__${nextType}`
        return { ...item, cartKey: nextKey, itemOrderType: nextType }
      })
    )
  }

  // Open Split Quantity modal directly (separate from Parcel toggle)
  const openSplitQuantityModal = (cartKey) => {
    const target = cartItems.find((i) => getItemKey(i) === cartKey)
    if (!target || target.quantity <= 1) return
    setSplitModalItem({ cartKey, item: target })
    setSplitQtyInput('1')
  }

  const confirmSplitQuantity = (e) => {
    e?.preventDefault()
    if (!splitModalItem) return
    const { cartKey, item } = splitModalItem
    if (item.quantity <= 1) {
      setSplitModalItem(null)
      return
    }
    const maxSplit = Math.max(1, item.quantity - 1)
    const qtyToSplit = Math.min(Math.max(1, parseInt(splitQtyInput, 10) || 1), maxSplit)
    const currentType = item.itemOrderType || orderType || 'DINE_IN'
    const nextKey = `${item.id}__${currentType}__split_${Date.now()}`

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => getItemKey(i) === cartKey)
      if (idx === -1) return prev
      const currentItem = prev[idx]
      const remainingQty = currentItem.quantity - qtyToSplit
      const updated = prev.map((i) =>
        getItemKey(i) === cartKey ? { ...i, quantity: remainingQty } : i
      )
      const insertAt = Math.min(idx + 1, updated.length)
      return [
        ...updated.slice(0, insertAt),
        {
          ...currentItem,
          cartKey: nextKey,
          itemOrderType: currentType,
          quantity: qtyToSplit,
          addons: [...(currentItem.addons || [])],
        },
        ...updated.slice(insertAt),
      ]
    })
    setSplitModalItem(null)
  }

  const removeFromCart = (cartKey) => {
    setCartItems((prev) => prev.filter((i) => getItemKey(i) !== cartKey))
  }

  const clearCart = () => {
    setCartItems([])
    setNotes('')
    setExtraDiscount(0)
    setDiscountPercent(0)
    setCustomDiscountEditing(false)
    setRedeemPoints(0)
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

  const handleClearAllClick = async () => {
    if (editingOrderId) {
      try {
        await apiRequest(`/admin/orders/${editingOrderId}`, {
          method: 'DELETE',
          isAdmin: true,
        })
        window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
      } catch (err) {
        console.error('Failed to remove held bill on clear all:', err)
      }
    }
    clearCart()
  }

  const addCustomAddon = (cartKey) => {
    const name = customAddonName.trim()
    const price = Math.max(0, Number(customAddonPrice || 0))
    if (!name) return
    setCartItems((prev) =>
      prev.map((item) => {
        if (getItemKey(item) !== cartKey) return item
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
    return cartItems.filter((i) => i.id === productId).reduce((sum, i) => sum + i.quantity, 0)
  }

  // Calculations (respects per-item Dine-In vs Parcel split)
  const getAddonUnitTotal = (item) => (item.addons || []).reduce((sum, addon) => sum + Number(addon.price || 0), 0)
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price + getAddonUnitTotal(item)) * item.quantity, 0)
  const totalCartQty = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const takeawayExtraTotal = cartItems.reduce((sum, item) => {
    const itemType = item.itemOrderType || orderType
    if (itemType !== 'PICKUP') return sum
    return sum + Number(item.takeawayExtraCost || item.takeaway_extra_cost || 0) * item.quantity
  }, 0)
  const displaySubtotal = subtotal + takeawayExtraTotal
  const deliveryFee = orderType === 'DELIVERY' ? (displaySubtotal >= 500 ? 0 : 40) : 0
  const computedDiscount =
    discountPercent > 0
      ? Number(((displaySubtotal * discountPercent) / 100).toFixed(2))
      : Number(extraDiscount) || 0
  const safeDiscount = Math.min(Math.max(computedDiscount, 0), displaySubtotal + deliveryFee)
  const discountRatio = displaySubtotal > 0 && safeDiscount > 0 ? Math.min(safeDiscount / displaySubtotal, 1) : 0
  const availableCustPts = Math.floor(Number(selectedCustomer?.current_points || 0))
  const maxPosPtsByBill = Math.floor((displaySubtotal * 0.1) / 0.5)
  const maxPosRedeemPts = Math.min(availableCustPts, maxPosPtsByBill)
  const activeRedeemPts =
    selectedCustomer && displaySubtotal >= 500 && availableCustPts >= 100 && safeDiscount === 0 && Number(redeemPoints || 0) >= 100
      ? Math.min(Math.floor(Number(redeemPoints)), maxPosRedeemPts)
      : 0
  const pointsDiscount = Number((activeRedeemPts * 0.5).toFixed(2))
  const grandTotal = Math.max(0, displaySubtotal + deliveryFee - safeDiscount - pointsDiscount)
  const totalRoyaltyPoints = Number((grandTotal * 0.05).toFixed(2))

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
  const playKotSentChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      ;[587.33, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.11)
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.11)
        gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + idx * 0.11 + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.11 + 0.22)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ctx.currentTime + idx * 0.11)
        osc.stop(ctx.currentTime + idx * 0.11 + 0.23)
      })
    } catch {
      // ignore audio blocks
    }
  }

  const handleCheckoutBill = async ({ holdBill = false, quickPrint = false, skipKot = true, overrideMethod = null } = {}) => {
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
        items: cartItems.map((i) => ({
          productId: i.id,
          quantity: i.quantity,
          itemOrderType: i.itemOrderType || orderType,
          addons: i.addons || [],
        })),
        extraDiscount: safeDiscount,
        redeemPoints: activeRedeemPts,
        paymentMethod: activeMethod,
        paymentBreakdown: !holdBill && isSplitPayment ? paymentBreakdown : [],
        notes: combinedNotes,
        autoComplete: !holdBill,
        holdBill,
        skipKot,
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
      if (holdBill && !skipKot) {
        playKotSentChime()
      }
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))

      const currentCartSnapshot = [...cartItems]
      const orderIdForDelta = res.order?.id || editingOrderId
      const deltaKotItems =
        holdBill && orderIdForDelta && isKotPrinted(orderIdForDelta)
          ? getKotDeltaItems(orderIdForDelta, currentCartSnapshot)
          : null

      if (quickPrint && !holdBill && res.invoice?.invoice_number) {
        const orderId = res.order?.id || editingOrderId
        const settlePrintMode = isKotPrinted(orderId) ? 'bills_only' : 'all'
        if (isPrinterConnected()) {
          try {
            const invData = await apiRequest(`/orders/invoice/${res.invoice.invoice_number}`)
            await printInvoiceDirect(invData, { printMode: settlePrintMode })
            setCompletedData({ ...res, holdBill, currentCartSnapshot })
          } catch {
            setKotItemsOverride(null)
            setInvoicePrintMode(settlePrintMode)
            setAutoPrintInvoice(true)
            setActiveInvoiceNumber(res.invoice.invoice_number)
          }
        } else {
          setKotItemsOverride(null)
          setInvoicePrintMode(settlePrintMode)
          setAutoPrintInvoice(true)
          setActiveInvoiceNumber(res.invoice.invoice_number)
        }
      } else if (!(holdBill && skipKot)) {
        setCompletedData({ ...res, holdBill, kotItemsOverride: deltaKotItems, currentCartSnapshot })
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
                  items: cartItems.map((i) => ({
          productId: i.id,
          quantity: i.quantity,
          itemOrderType: i.itemOrderType || orderType,
          addons: i.addons || [],
        })),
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
      {/* ─── MAIN SPLIT WORKSPACE (Clean POSITEASY Layout, No Duplicate Navbars) ─── */}
      <div className="pos-split-layout">
        {/* LEFT / CENTER: PRODUCT CATALOG (No Images, Clean Cards) */}
        <div className="pos-catalog-panel">
          {/* Search + Quick Controls Row */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="pos-search-wrap" style={{ flex: '1 1 200px' }}>
              <Search size={15} />
              <input
                ref={searchInputRef}
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search Product (Ctrl+/)"
                className="pos-search-input"
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch('')}
                  style={{ position: 'absolute', right: '8px', background: '#0F172A', color: '#FFFFFF', border: 'none', width: '24px', height: '24px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="pos-action-pill"
              onClick={openRecentBillsModal}
              title="Edit Recent or Hold Bills"
            >
              <Pencil size={12} /> Recent / Edit
            </button>

            <button
              type="button"
              className="pos-action-pill"
              style={{ background: '#FEF3C7', borderColor: '#F59E0B', color: '#92400E', fontWeight: 800 }}
              onClick={() => window.dispatchEvent(new Event('chocodor:open-kot-unbilled'))}
              title="View KOT orders (including Completed) waiting for billing"
            >
              🧾 KOT Unbilled
            </button>

            <button
              type="button"
              className="pos-action-pill"
              style={
                onlineOrders.some((o) => o.status === 'NEW' || o.status === 'CONFIRMED')
                  ? { background: '#FBF3F5', borderColor: '#5B2333', color: '#5B2333' }
                  : undefined
              }
              onClick={() => {
                setOnlineOrdersOpen(true)
                loadOnlineOrders(true)
              }}
            >
              🌐 Online ({onlineOrders.filter((o) => o.status === 'NEW' || o.status === 'CONFIRMED').length})
            </button>

            <button
              type="button"
              className="pos-action-pill"
              style={
                printerReady
                  ? { background: '#ECFDF3', borderColor: '#BBF7D0', color: '#15803D' }
                  : undefined
              }
              onClick={() => setPrinterModalOpen(true)}
              title="Setup Caysn CN811-UEWB Thermal Printer (iPad / Android / PC)"
            >
              <Printer size={12} /> {printerReady ? 'Printer Ready' : 'Printer'}
            </button>

            <button
              type="button"
              className={`pos-action-pill ${onlyTodayMenu ? 'pos-action-pill--active' : ''}`}
              onClick={() => setOnlyTodayMenu(!onlyTodayMenu)}
            >
              {onlyTodayMenu ? '● Live' : 'All'}
            </button>
          </div>

          {/* Product Grid (Text-Only Fast Tap Cards, Zero Images) */}
          <div className="pos-product-grid pos-product-grid--no-img">
            {filteredProducts.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 16px', color: '#667085', fontSize: '13px' }}>
                No products match your search or filter.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const inCartQty = getItemQty(p.id)
                const comboItems = getComboItems(p)
                const isComboOpen = expandedComboId === p.id
                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    className={`pos-product-card pos-product-card--simple ${inCartQty > 0 ? 'pos-product-card--active' : ''}`}
                    style={{ position: 'relative', overflow: 'visible', zIndex: isComboOpen ? 60 : 1 }}
                    onClick={() => addToCart(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        addToCart(p)
                      }
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                      <h4 className="pos-product-card__name">{p.name}</h4>
                      {inCartQty > 0 && (
                        <span className="pos-product-card__qty-badge" style={{ position: 'static', flexShrink: 0 }}>
                          {inCartQty}
                        </span>
                      )}
                    </div>

                    {comboItems.length > 0 && (
                      <div onClick={(e) => e.stopPropagation()} style={{ marginTop: '4px', position: 'relative' }}>
                        <button
                          type="button"
                          onClick={() => setExpandedComboId(isComboOpen ? null : p.id)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '4px 8px',
                            borderRadius: '8px',
                            border: '1px solid #E6C5CE',
                            background: '#FBF3F5',
                            color: '#5B2333',
                            fontSize: '10.5px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          <span>Combo Items ({comboItems.length})</span>
                          <span>{isComboOpen ? '▲' : '▼'}</span>
                        </button>
                        {isComboOpen && (
                          <div
                            style={{
                              position: 'absolute',
                              top: 'calc(100% + 4px)',
                              left: 0,
                              right: 0,
                              zIndex: 70,
                              padding: '8px 9px',
                              borderRadius: '10px',
                              background: '#FFFFFF',
                              border: '1.5px solid #5B2333',
                              boxShadow: '0 12px 28px rgba(16,24,40,0.18)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '5px',
                              fontSize: '10.5px',
                              color: '#344054',
                              fontWeight: 600,
                              textAlign: 'left',
                            }}
                          >
                            {comboItems.map((cItem, cIdx) => (
                              <div key={cIdx} style={{ display: 'flex', gap: '4px', alignItems: 'flex-start' }}>
                                <span style={{ color: '#5B2333', fontWeight: 900 }}>•</span>
                                <span>{cItem}</span>
                              </div>
                            ))}

                            {comboItems.some((x) => /mojito/i.test(x)) && (
                              <div style={{ borderTop: '1px dashed #EAECF0', paddingTop: '5px', marginTop: '2px' }}>
                                <div style={{ fontSize: '9.5px', fontWeight: 800, color: '#5B2333', marginBottom: '4px' }}>
                                  🍹 Select Mojito to Add:
                                </div>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                  {['Classic Mint', 'Blue Lagoon', 'Strawberry'].map((mj) => (
                                    <button
                                      key={mj}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        addToCart(p, { name: `Mojito: ${mj}`, price: 0 })
                                        setExpandedComboId(null)
                                      }}
                                      style={{
                                        padding: '3px 7px',
                                        borderRadius: '999px',
                                        border: '1px solid #5B2333',
                                        background: '#FBF3F5',
                                        color: '#5B2333',
                                        fontSize: '10px',
                                        fontWeight: 800,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      + {mj}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {comboItems.some((x) => /thickshake/i.test(x)) && (
                              <div style={{ borderTop: '1px dashed #EAECF0', paddingTop: '5px', marginTop: '2px' }}>
                                <div style={{ fontSize: '9.5px', fontWeight: 800, color: '#5B2333', marginBottom: '4px' }}>
                                  🥤 Select Thickshake to Add:
                                </div>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                  {['Lotus Biscoff', 'Cold Milo', 'Chocolate'].map((ts) => (
                                    <button
                                      key={ts}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        addToCart(p, { name: `Thickshake: ${ts}`, price: 0 })
                                        setExpandedComboId(null)
                                      }}
                                      style={{
                                        padding: '3px 7px',
                                        borderRadius: '999px',
                                        border: '1px solid #5B2333',
                                        background: '#FBF3F5',
                                        color: '#5B2333',
                                        fontSize: '10px',
                                        fontWeight: 800,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      + {ts}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pos-product-card__footer">
                      <span className="pos-product-card__price">{formatPrice(p.price)}</span>
                      {inCartQty > 0 && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#FFFFFF', border: '1px solid #E6C5CE', borderRadius: '999px', padding: '2px 4px' }}
                        >
                          <button
                            type="button"
                            onClick={() => updateProductTotalQty(p.id, -1)}
                            style={{ width: '20px', height: '20px', borderRadius: '50%', border: 'none', background: '#F2F4F7', fontWeight: 800, cursor: 'pointer', fontSize: '12px' }}
                          >
                            −
                          </button>
                          <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#101828', minWidth: '14px', textAlign: 'center' }}>
                            {inCartQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateProductTotalQty(p.id, 1)}
                            style={{ width: '20px', height: '20px', borderRadius: '50%', border: 'none', background: '#5B2333', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer', fontSize: '12px' }}
                          >
                            +
                          </button>
                        </div>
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

        {/* RIGHT: ORDER / CART PANEL (POSITEASY Clean Layout) */}
        <aside className={`pos-cart-panel ${mobileCartOpen ? 'pos-cart-panel--open' : ''}`}>
          {/* Editing Existing Bill Banner */}
          {editingOrderId && (
            <div style={{ background: '#FBF3F5', border: '1.5px solid #5B2333', borderRadius: '10px', padding: '7px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#5B2333' }}>
                ✎ Editing: {editingOrderNumber}
              </span>
              <button
                type="button"
                onClick={clearCart}
                style={{ background: '#FFFFFF', border: '1px solid #E6C5CE', color: '#5B2333', borderRadius: '6px', padding: '3px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Top Bar: DINE-IN | PARCEL | DELIVERY + Clear all + Mobile Close */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
              {ORDER_TYPES.map((t) => {
                const active = orderType === t.value
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setOrderType(t.value)
                      const nextItemType = t.value === 'PICKUP' ? 'PICKUP' : t.value === 'DELIVERY' ? 'DELIVERY' : 'DINE_IN'
                      setCartItems((prev) => {
                        const merged = []
                        for (const item of prev) {
                          const nextKey = `${item.id}__${nextItemType}`
                          const existingIdx = merged.findIndex((m) => m.cartKey === nextKey)
                          if (existingIdx >= 0) {
                            merged[existingIdx] = {
                              ...merged[existingIdx],
                              quantity: merged[existingIdx].quantity + item.quantity,
                            }
                          } else {
                            merged.push({ ...item, cartKey: nextKey, itemOrderType: nextItemType })
                          }
                        }
                        return merged
                      })
                      if (t.value === 'DINE_IN') {
                        if (!tableNo || tableNo.startsWith('Token')) setTableNo(diningTables[0]?.name || 'Table 1')
                      } else if (t.value === 'PICKUP') {
                        if (!tableNo || tableNo.startsWith('Table')) setTableNo('Token #1')
                      } else if (t.value === 'DELIVERY') {
                        if (tableNo.startsWith('Table') || tableNo.startsWith('Token')) setTableNo('')
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '7px 6px',
                      borderRadius: '8px',
                      border: active ? '1.5px solid #5B2333' : '1px solid #EAECF0',
                      background: active ? '#5B2333' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#344054',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.label.toUpperCase()}
                  </button>
                )
              })}
            </div>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllClick}
                style={{ background: 'none', border: 'none', color: '#441825', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
              >
                Clear all
              </button>
            )}
            <button
              type="button"
              className="pos-cart-close-mobile"
              onClick={() => setMobileCartOpen(false)}
              aria-label="Close bill panel"
            >
              <X size={16} />
            </button>
          </div>

          {/* POSITEASY Icon Toolbar: Discount (%) | Hold (Hand) | KOT | Customer Phone */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', paddingBottom: '6px', borderBottom: '1px solid #F2F4F7' }}>
            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#667085' }}>
              {orderType === 'DINE_IN' ? tableNo : orderType === 'PICKUP' ? (tableNo || 'Parcel') : 'Delivery'}
              {!isWalkInGuest && (customerName || customerMobile) && (
                <button
                  type="button"
                  onClick={() => setShowCustomerBox(true)}
                  title="Edit Customer Details"
                  style={{ color: '#15803D', marginLeft: '6px', background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11.5px', fontWeight: 700 }}
                >
                  • {customerName || customerMobile} <Pencil size={11} />
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setShowDiscountBox((v) => !v)}
                title="Discount"
                style={{
                  width: '30px', height: '30px', borderRadius: '8px',
                  border: showDiscountBox || safeDiscount > 0 ? '1px solid #16A34A' : '1px solid #E4E7EC',
                  background: showDiscountBox || safeDiscount > 0 ? '#ECFDF3' : '#FFFFFF',
                  color: showDiscountBox || safeDiscount > 0 ? '#15803D' : '#475467',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                }}
              >
                <Percent size={14} />
              </button>
              <button
                type="button"
                disabled={submitting || cartItems.length === 0}
                onClick={() => handleCheckoutBill({ holdBill: true, skipKot: true })}
                title="Hold Bill (Without KOT)"
                style={{
                  height: '30px', padding: '0 9px', borderRadius: '8px',
                  border: '1px solid #FDE68A',
                  background: '#FFFBEB',
                  color: '#B45309',
                  fontSize: '11px', fontWeight: 800,
                  display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer',
                  opacity: cartItems.length === 0 ? 0.45 : 1,
                }}
              >
                <Hand size={14} /> Hold
              </button>
              <button
                type="button"
                disabled={submitting || cartItems.length === 0}
                onClick={() => handleCheckoutBill({ holdBill: true, skipKot: false })}
                title="Send to KOT Kitchen"
                style={{
                  height: '30px', padding: '0 9px', borderRadius: '8px',
                  border: '1px solid #E4E7EC',
                  background: '#F8FAFC',
                  color: '#0F172A',
                  fontSize: '11px', fontWeight: 800,
                  display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer',
                  opacity: cartItems.length === 0 ? 0.45 : 1,
                }}
              >
                <ChefHat size={14} /> KOT
              </button>
              <button
                type="button"
                onClick={() => setShowCustomerBox((v) => !v)}
                title="Customer Mobile & Name"
                style={{
                  width: '30px', height: '30px', borderRadius: '8px',
                  border: showCustomerBox || !isWalkInGuest ? '1px solid #16A34A' : '1px solid #E4E7EC',
                  background: showCustomerBox || !isWalkInGuest ? '#ECFDF3' : '#FFFFFF',
                  color: showCustomerBox || !isWalkInGuest ? '#15803D' : '#475467',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                }}
              >
                <Phone size={14} />
              </button>
            </div>
          </div>

          {/* Expandable Customer Mobile & Name Bar */}
          {showCustomerBox && (
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '6px', background: '#F9FAFB', padding: '8px', borderRadius: '10px', border: '1px solid #EAECF0' }}>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input
                  type="tel"
                  value={customerMobile}
                  onChange={(e) => {
                    setIsWalkInGuest(false)
                    setCustomerMobile(e.target.value)
                  }}
                  placeholder="Enter 10-digit mobile..."
                  style={{ flex: 1, minWidth: 0, padding: '6px 9px', borderRadius: '8px', border: '1px solid #E4E7EC', fontSize: '12px', background: '#FFFFFF' }}
                />
                <button
                  type="button"
                  onClick={clearCustomer}
                  style={{
                    padding: '6px 9px', borderRadius: '8px',
                    border: isWalkInGuest ? '1px solid #5B2333' : '1px solid #E4E7EC',
                    background: isWalkInGuest ? '#FBF3F5' : '#FFFFFF',
                    color: isWalkInGuest ? '#5B2333' : '#475467',
                    fontSize: '11px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
                  }}
                >
                  {isWalkInGuest ? '✓ Walk-in' : 'Walk-in'}
                </button>
              </div>
              {searchResults.length > 0 && (
                <div style={{ position: 'absolute', top: '42px', left: '8px', right: '8px', zIndex: 120, background: '#FFFFFF', borderRadius: '10px', boxShadow: '0 12px 28px rgba(16, 24, 40, 0.16)', border: '1px solid #EAECF0', maxHeight: '150px', overflowY: 'auto' }}>
                  {searchResults.map((c) => (
                    <div key={c.id} onClick={() => selectExistingCustomer(c)} style={{ padding: '8px 10px', borderBottom: '1px solid #F2F4F7', cursor: 'pointer', fontSize: '12px' }}>
                      <strong>{c.name}</strong> &bull; {c.mobile} <span style={{ color: '#5B2333', fontWeight: 700 }}>({c.current_points || 0} pts)</span>
                    </div>
                  ))}
                </div>
              )}
              {selectedCustomer ? (
                <div style={{ background: '#ECFDF3', color: '#15803D', padding: '7px 10px', borderRadius: '8px', fontSize: '11.5px', fontWeight: 700, display: 'grid', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <UserCheck size={13} /> {selectedCustomer.name}
                    </span>
                    <button type="button" onClick={clearCustomer} style={{ background: 'none', border: 'none', color: '#15803D', cursor: 'pointer', fontWeight: 800 }}>✕</button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', fontSize: '11px', color: '#166534' }}>
                    <span>
                      👑 Available: <strong>{Number(selectedCustomer.current_points || 0)} pts</strong> (Worth <strong>₹{Math.floor(Number(selectedCustomer.current_points || 0) * 0.5)}</strong>)
                    </span>
                    {displaySubtotal >= 500 && maxPosRedeemPts >= 100 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (activeRedeemPts > 0) {
                            setRedeemPoints(0)
                          } else {
                            setExtraDiscount(0)
                            setRedeemPoints(maxPosRedeemPts)
                          }
                        }}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          border: '1px solid #16A34A',
                          background: activeRedeemPts > 0 ? '#15803D' : '#FFFFFF',
                          color: activeRedeemPts > 0 ? '#FFFFFF' : '#15803D',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {activeRedeemPts > 0
                          ? `✓ Redeemed ${activeRedeemPts} pts (−₹${Math.round(pointsDiscount)})`
                          : `Redeem ${maxPosRedeemPts} pts (−₹${Math.round(maxPosRedeemPts * 0.5)})`}
                      </button>
                    ) : (
                      <span style={{ fontSize: '10px', color: '#166534' }}>
                        Min ₹500 bill &amp; 100 pts (Max 10% off)
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setIsWalkInGuest(false)
                    setCustomerName(e.target.value)
                  }}
                  placeholder={isSearching ? 'Searching...' : 'Customer Name (optional)'}
                  style={{ width: '100%', padding: '6px 9px', borderRadius: '8px', border: '1px solid #E4E7EC', fontSize: '12px', background: '#FFFFFF' }}
                />
              )}
            </div>
          )}

          {/* Table / Parcel Token Compact Selector */}
          {orderType === 'DINE_IN' ? (
            <div style={{ display: 'flex', gap: '5px', overflowX: 'auto', paddingBottom: '2px' }}>
              {(diningTables.length > 0 ? diningTables.map((t) => t.name) : ['Table 1', 'Table 2', 'Table 3', 'Table 4']).map((tName) => {
                const active = tableNo === tName
                return (
                  <button
                    key={tName}
                    type="button"
                    onClick={() => setTableNo(tName)}
                    style={{
                      flexShrink: 0, padding: '4px 10px', borderRadius: '7px',
                      border: active ? '1px solid #0F172A' : '1px solid #E4E7EC',
                      background: active ? '#0F172A' : '#F9FAFB',
                      color: active ? '#FFFFFF' : '#475467',
                      fontSize: '11px', fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    {tName}
                  </button>
                )
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#F9FAFB', border: '1px solid #E4E7EC', borderRadius: '8px', padding: '5px 9px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475467', whiteSpace: 'nowrap' }}>
                {orderType === 'PICKUP' ? 'Parcel Token:' : 'Delivery Note:'}
              </span>
              <input
                type="text"
                value={tableNo}
                onChange={(e) => setTableNo(e.target.value)}
                placeholder={orderType === 'PICKUP' ? 'Token #1' : 'Address / Phone'}
                style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontSize: '12px', fontWeight: 700, color: '#101828', outline: 'none' }}
              />
            </div>
          )}

          {/* Scrollable Cart Items (POSITEASY Clean Rows with Split Parcel/Dine-In) */}
          <div className="pos-cart-items-list">
            {cartItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 12px', color: '#98A2B3', fontSize: '12.5px' }}>
                <ShoppingBag size={26} style={{ margin: '0 auto 6px', opacity: 0.45 }} />
                <div>Tap any product to add</div>
              </div>
            ) : (
              cartItems.map((item) => {
                const cKey = getItemKey(item)
                const itemType = item.itemOrderType || orderType
                const isParcelLine = itemType === 'PICKUP'
                const unitPrice = item.price + getAddonUnitTotal(item) + (isParcelLine ? Number(item.takeawayExtraCost || item.takeaway_extra_cost || 0) : 0)
                const discountedUnitPrice = discountRatio > 0 ? Number((unitPrice * (1 - discountRatio)).toFixed(2)) : unitPrice
                const lineTotal = discountedUnitPrice * item.quantity
                const showAddons = expandedAddonItemId === cKey

                return (
                  <div key={cKey} className="pos-cart-item-card">
                    {/* Single horizontal row: [Delete or Minus] [Qty] [+] [Unit Price] [Item Name] [Addons] [Split] [Parcel] [Total] */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      {item.quantity <= 1 ? (
                        <button
                          type="button"
                          onClick={() => removeFromCart(cKey)}
                          style={{ width: '21px', height: '21px', borderRadius: '50%', border: '1px solid #FECACA', background: '#FEF2F2', color: '#EA580C', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                          aria-label={`Remove ${item.name}`}
                          title="Delete item"
                        >
                          <Trash2 size={11} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateQty(cKey, -1)}
                          style={{ width: '21px', height: '21px', borderRadius: '50%', border: '1px solid #D0D5DD', background: '#FFFFFF', color: '#101828', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                          title="Decrease qty"
                        >
                          −
                        </button>
                      )}

                      <span style={{ fontSize: '12px', fontWeight: 800, color: '#101828', minWidth: '14px', textAlign: 'center', flexShrink: 0 }}>{item.quantity}</span>

                      <button
                        type="button"
                        onClick={() => updateQty(cKey, 1)}
                        style={{ width: '21px', height: '21px', borderRadius: '50%', border: 'none', background: '#16A34A', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                        title="Increase qty"
                      >
                        +
                      </button>

                      <span style={{ fontSize: '11px', color: '#667085', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {discountRatio > 0 ? (
                          <>
                            <span style={{ textDecoration: 'line-through', color: '#98A2B3', marginRight: '3px' }}>×{formatPrice(unitPrice)}</span>
                            <strong style={{ color: '#101828' }}>×{formatPrice(discountedUnitPrice)}</strong>
                          </>
                        ) : (
                          <>×{formatPrice(unitPrice)}</>
                        )}
                      </span>

                      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#101828', lineHeight: 1.25, wordBreak: 'break-word' }}>
                          {item.name}
                        </span>
                        {isParcelLine && orderType === 'DINE_IN' && (
                          <span style={{ fontSize: '9px', fontWeight: 800, color: '#5B2333', background: '#FBF3F5', padding: '1px 4px', borderRadius: '4px', flexShrink: 0 }}>
                            PARCEL
                          </span>
                        )}
                        {!isParcelLine && orderType === 'PICKUP' && (
                          <span style={{ fontSize: '9px', fontWeight: 800, color: '#4338CA', background: '#EEF2FF', padding: '1px 4px', borderRadius: '4px', flexShrink: 0 }}>
                            DINE-IN
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedAddonItemId(showAddons ? null : cKey)}
                        title="Addons / Notes"
                        style={{
                          width: '21px', height: '22px', borderRadius: '6px', border: 'none',
                          background: (item.addons || []).length > 0 ? '#FBF3F5' : 'transparent',
                          color: (item.addons || []).length > 0 ? '#5B2333' : '#667085',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
                        }}
                      >
                        <FileText size={12} />
                      </button>

                      {item.quantity > 1 && (
                        <button
                          type="button"
                          onClick={() => openSplitQuantityModal(cKey)}
                          title={`Split ${item.name} into separate line`}
                          style={{
                            width: '22px', height: '22px', borderRadius: '6px',
                            border: '1px solid #E4E7EC',
                            background: '#FFFFFF',
                            color: '#475467',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
                          }}
                        >
                          <Scissors size={12} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleLineOrderType(cKey)}
                        title={isParcelLine ? 'Switch to Dine-In' : 'Mark as Parcel (+₹5)'}
                        style={{
                          width: '22px', height: '22px', borderRadius: '6px',
                          border: isParcelLine ? '1px solid #5B2333' : '1px solid #E4E7EC',
                          background: isParcelLine ? '#FBF3F5' : '#FFFFFF',
                          color: isParcelLine ? '#5B2333' : '#475467',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
                        }}
                      >
                        <Package size={12} />
                      </button>

                      <strong style={{ fontSize: '12.5px', color: '#101828', whiteSpace: 'nowrap', flexShrink: 0, textAlign: 'right' }}>
                        {formatPrice(lineTotal)}
                      </strong>
                    </div>

                    {(item.addons || []).length > 0 && (
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', paddingLeft: '28px' }}>
                        {(item.addons || []).map((ad, adIdx) => (
                          <span
                            key={adIdx}
                            style={{ fontSize: '10px', fontWeight: 700, color: '#5B2333', background: '#FBF3F5', padding: '1px 6px', borderRadius: '999px' }}
                          >
                            + {ad.name}{Number(ad.price || 0) > 0 ? ` (₹${ad.price})` : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    {/loaded fries|fries|chicken|burger/i.test(item.name || '') && (
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center', marginTop: '4px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 700, color: '#667085' }}>🧀 Cheese:</span>
                        {CHEESE_ADDONS.map((addon) => {
                          const active = (item.addons || []).some((row) => row.name === addon.name)
                          return (
                            <button
                              key={addon.name}
                              type="button"
                              onClick={() => toggleCartAddon(cKey, addon)}
                              style={{
                                padding: '2px 8px',
                                borderRadius: '999px',
                                border: active ? '1.5px solid #5B2333' : '1px solid #D0D5DD',
                                background: active ? '#5B2333' : '#FFFFFF',
                                color: active ? '#FFFFFF' : '#344054',
                                fontSize: '10px',
                                fontWeight: 800,
                                cursor: 'pointer',
                              }}
                            >
                              {addon.name} +₹{addon.price}
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {showAddons && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', paddingTop: '6px', marginTop: '4px', borderTop: '1px dashed #EAECF0' }}>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {POS_ADDONS.map((addon) => {
                            const active = (item.addons || []).some((row) => row.name === addon.name)
                            return (
                              <button
                                key={addon.name}
                                type="button"
                                onClick={() => toggleCartAddon(cKey, addon)}
                                style={{
                                  padding: '3px 7px', borderRadius: '999px',
                                  border: active ? '1px solid #16A34A' : '1px solid #E4E7EC',
                                  background: active ? '#ECFDF3' : '#FFFFFF',
                                  color: active ? '#15803D' : '#475467',
                                  fontSize: '10px', fontWeight: 700, cursor: 'pointer',
                                }}
                              >
                                {addon.name} +{formatPrice(addon.price)}
                              </button>
                            )
                          })}
                          {(item.addons || [])
                            .filter((a) => !POS_ADDONS.some((p) => p.name === a.name))
                            .map((custom, idx) => (
                              <button
                                key={`${custom.name}-${idx}`}
                                type="button"
                                onClick={() => toggleCartAddon(cKey, custom)}
                                style={{
                                  padding: '3px 7px', borderRadius: '999px',
                                  border: '1px solid #5B2333', background: '#FBF3F5', color: '#5B2333',
                                  fontSize: '10px', fontWeight: 700, cursor: 'pointer',
                                }}
                              >
                                {custom.name} +{formatPrice(custom.price)} ✕
                              </button>
                            ))}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 64px auto', gap: '4px' }}>
                          <input
                            type="text"
                            value={customAddonName}
                            onChange={(e) => setCustomAddonName(e.target.value)}
                            placeholder="Custom add-on"
                            style={{ minWidth: 0, padding: '5px 7px', borderRadius: '6px', border: '1px solid #E4E7EC', fontSize: '11px' }}
                          />
                          <input
                            type="number"
                            min="0"
                            value={customAddonPrice}
                            onChange={(e) => setCustomAddonPrice(e.target.value)}
                            placeholder="₹"
                            style={{ padding: '5px 6px', borderRadius: '6px', border: '1px solid #E4E7EC', fontSize: '11px' }}
                          />
                          <button
                            type="button"
                            onClick={() => addCustomAddon(cKey)}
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

          {/* Discount Quick Bar */}
          {showDiscountBox && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', background: '#F9FAFB', padding: '6px 8px', borderRadius: '8px', border: '1px solid #EAECF0' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#475467' }}>Discount:</span>
              <button
                type="button"
                onClick={() => setCustomDiscountEditing((v) => !v)}
                title="Edit custom discount amount"
                style={{ width: '24px', height: '24px', borderRadius: '50%', border: '1px solid #E4E7EC', background: customDiscountEditing ? '#5B2333' : '#FFFFFF', color: customDiscountEditing ? '#FFFFFF' : '#475467', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <Pencil size={11} />
              </button>
              {[10, 15, 20].map((pct) => {
                const isPctActive = discountPercent === pct
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      if (isPctActive) {
                        setDiscountPercent(0)
                        setExtraDiscount(0)
                      } else {
                        setDiscountPercent(pct)
                        setExtraDiscount(0)
                        setCustomDiscountEditing(false)
                      }
                    }}
                    style={{
                      padding: '3px 9px',
                      borderRadius: '999px',
                      border: isPctActive ? '1px solid #5B2333' : '1px solid #E4E7EC',
                      background: isPctActive ? '#5B2333' : '#FFFFFF',
                      color: isPctActive ? '#FFFFFF' : '#101828',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {pct}%
                  </button>
                )
              })}
              {customDiscountEditing && (
                <input
                  type="number"
                  min="0"
                  value={extraDiscount || ''}
                  onChange={(e) => {
                    setDiscountPercent(0)
                    setExtraDiscount(e.target.value)
                  }}
                  placeholder="₹ Amt"
                  style={{ width: '68px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #E4E7EC', fontSize: '11.5px' }}
                />
              )}
              {safeDiscount > 0 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: 'auto' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#15803D', background: '#ECFDF3', padding: '2px 7px', borderRadius: '999px' }}>
                    {discountPercent > 0 ? `${discountPercent}% Applied` : 'Discount Applied'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountPercent(0)
                      setExtraDiscount(0)
                      setCustomDiscountEditing(false)
                    }}
                    title="Disable discount"
                    style={{ width: '22px', height: '22px', borderRadius: '50%', border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Summary (POSITEASY Style) */}
          <div style={{ borderTop: '1px solid #EAECF0', paddingTop: '6px' }}>
            <button
              type="button"
              onClick={() => setShowSummaryDetails((v) => !v)}
              style={{ width: '100%', background: 'none', border: 'none', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: '#475467', cursor: 'pointer', padding: '2px 0 6px' }}
            >
              <span>{showSummaryDetails ? 'Hide Summary' : 'Show Summary'}</span>
              {showSummaryDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>

            {showSummaryDetails && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', marginBottom: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                  <span>Total No Of Items</span>
                  <strong style={{ color: '#101828' }}>{cartItems.length}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                  <span>Total Order Quantity</span>
                  <strong style={{ color: '#101828' }}>{totalCartQty}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                  <span>Order Summary</span>
                  <strong style={{ color: '#101828' }}>{formatPrice(subtotal)}</strong>
                </div>
                {takeawayExtraTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803D' }}>
                    <span>Parcel Extra</span>
                    <strong>{formatPrice(takeawayExtraTotal)}</strong>
                  </div>
                )}
                {deliveryFee > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475467' }}>
                    <span>Delivery Fee</span>
                    <strong>{formatPrice(deliveryFee)}</strong>
                  </div>
                )}
                {safeDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16A34A' }}>
                    <span>Additional Discount</span>
                    <strong>-{formatPrice(safeDiscount)}</strong>
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '16px', fontWeight: 800, color: '#101828', paddingTop: '6px', borderTop: '1px dashed #E4E7EC' }}>
              <span>Total Amount</span>
              <span>{formatPrice(grandTotal)}</span>
            </div>
          </div>

          {/* Selected Customer Loyalty Points & Redeemable Value Summary (always visible when customer is selected) */}
          {selectedCustomer && !showCustomerBox && (
            <div style={{ background: '#ECFDF3', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '5px 9px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '11px', fontWeight: 700, color: '#15803D' }}>
              <span>
                👑 {selectedCustomer.name}: <strong>{Number(selectedCustomer.current_points || 0)} pts</strong> (Worth <strong>₹{Math.floor(Number(selectedCustomer.current_points || 0) * 0.5)}</strong>)
              </span>
              {displaySubtotal >= 500 && maxPosRedeemPts >= 100 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (activeRedeemPts > 0) {
                      setRedeemPoints(0)
                    } else {
                      setExtraDiscount(0)
                      setRedeemPoints(maxPosRedeemPts)
                    }
                  }}
                  style={{
                    padding: '2px 7px',
                    borderRadius: '999px',
                    border: '1px solid #16A34A',
                    background: activeRedeemPts > 0 ? '#15803D' : '#FFFFFF',
                    color: activeRedeemPts > 0 ? '#FFFFFF' : '#15803D',
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {activeRedeemPts > 0
                    ? `✓ Redeemed −₹${Math.round(pointsDiscount)}`
                    : `Redeem ${maxPosRedeemPts} pts (−₹${Math.round(maxPosRedeemPts * 0.5)})`}
                </button>
              ) : (
                <span style={{ fontSize: '10px', color: '#166534' }}>Min ₹500 &amp; 100 pts</span>
              )}
            </div>
          )}

          {/* 1-Tap Payment Method Pills + Inline Split Inputs + Completed & Print + QR Button */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {['CASH', 'UPI', 'CARD', 'SPLIT'].map((m) => {
              const active = m === 'SPLIT' ? isSplitPayment : !isSplitPayment && paymentMethod === m
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (m === 'SPLIT') {
                      setIsSplitPayment(true)
                      if (!splitCash && !splitUpi && !splitCard && grandTotal > 0) {
                        setSplitUpi(String(grandTotal))
                      }
                      setSplitPopupOpen(true)
                    } else {
                      setIsSplitPayment(false)
                      setPaymentMethod(m)
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '999px',
                    border: active ? '1.5px solid #5B2333' : '1px solid #E4E7EC',
                    background: active ? '#5B2333' : '#FFFFFF',
                    color: active ? '#FFFFFF' : '#344054',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {m}
                </button>
              )
            })}
          </div>

          {/* Compact Split Payment Summary Bar (opens popup on click) */}
          {isSplitPayment && (
            <div
              onClick={() => setSplitPopupOpen(true)}
              style={{
                background: '#F9FAFB',
                border: '1px solid #EAECF0',
                borderRadius: '10px',
                padding: '8px 10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 700,
                color: '#344054',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Split: Cash ₹{Number(splitCash || 0)} • UPI ₹{Number(splitUpi || 0)} • Card ₹{Number(splitCard || 0)}
              </span>
              <span style={{ color: '#5B2333', fontWeight: 800, flexShrink: 0 }}>Edit</span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '6px' }}>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--orange"
              style={{ padding: '11px 14px', fontSize: '13.5px' }}
              onClick={() => handleCheckoutBill({ holdBill: false, quickPrint: true })}
            >
              <Printer size={15} /> Completed &amp; Print
            </button>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--outline"
              style={{ padding: '11px 12px', borderColor: '#5B2333', color: '#5B2333', background: '#FBF3F5' }}
              onClick={() => openUpiQrModal(isSplitPayment && Number(splitUpi) > 0 ? Number(splitUpi) : grandTotal)}
              title="Generate UPI QR Code (Q053745140@ybl / Q302887437@ybl)"
            >
              <QrCode size={15} />
            </button>
            <button
              type="button"
              disabled={submitting || cartItems.length === 0}
              className="pos-btn pos-btn--outline"
              style={{ padding: '11px 12px' }}
              onClick={openPaymentModal}
              title="Collect Payment / Keypad"
            >
              <Wallet size={15} />
            </button>
          </div>
        </aside>
      </div>

      {/* ─── MOBILE STICKY BOTTOM BAR (< 1024px) ─── */}
      <div className="pos-mobile-bar">
        <div
          onClick={() => setMobileCartOpen(true)}
          style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}
        >
          <span style={{ fontSize: '12px', color: '#475467', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {totalCartQty} {totalCartQty === 1 ? 'Item' : 'Items'} &bull; {orderType === 'DINE_IN' ? tableNo : orderType === 'PICKUP' ? 'Parcel' : 'Delivery'}
          </span>
          <strong style={{ fontSize: '16px', fontWeight: 800, color: '#101828', whiteSpace: 'nowrap' }}>
            {formatPrice(grandTotal)}
          </strong>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '6px' }}>
          <button
            type="button"
            disabled={submitting || cartItems.length === 0}
            onClick={() => handleCheckoutBill({ holdBill: true, skipKot: true })}
            title="Hold Bill (Without KOT)"
            style={{
              height: '36px', padding: '0 6px', borderRadius: '10px',
              border: '1px solid #FDE68A', background: '#FFFBEB', color: '#B45309',
              fontSize: '11.5px', fontWeight: 800,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px', cursor: 'pointer',
              opacity: cartItems.length === 0 ? 0.45 : 1,
            }}
          >
            <Hand size={13} /> Hold
          </button>
          <button
            type="button"
            disabled={submitting || cartItems.length === 0}
            onClick={() => handleCheckoutBill({ holdBill: true, skipKot: false })}
            title="Send to KOT Kitchen"
            style={{
              height: '36px', padding: '0 6px', borderRadius: '10px',
              border: '1px solid #E4E7EC', background: '#F8FAFC', color: '#0F172A',
              fontSize: '11.5px', fontWeight: 800,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px', cursor: 'pointer',
              opacity: cartItems.length === 0 ? 0.45 : 1,
            }}
          >
            <ChefHat size={13} /> KOT
          </button>
          <button
            type="button"
            className="pos-btn pos-btn--outline"
            style={{ height: '36px', padding: '0 6px', fontSize: '11.5px', justifyContent: 'center' }}
            onClick={() => setMobileCartOpen(true)}
          >
            Bill
          </button>
          <button
            type="button"
            disabled={cartItems.length === 0 || submitting}
            className="pos-btn pos-btn--orange"
            style={{ height: '36px', padding: '0 6px', fontSize: '11.5px', justifyContent: 'center' }}
            onClick={openPaymentModal}
          >
            Pay &rarr;
          </button>
        </div>
      </div>

      {/* ─── COLLECT PAYMENT MODAL (Matching Image 2) ─── */}
      {payModalOpen && (
        <div className="pos-pay-overlay">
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
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#5B2333' }}>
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
                  background: !isSplitPayment ? '#5B2333' : '#F2F4F7',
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
              /* Split Bill Mode (Vertical one-by-one fields) */
              <div style={{ background: '#F9FAFB', borderRadius: '12px', padding: '14px', border: '1px solid #EAECF0', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                    Cash (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={splitCash}
                      onChange={(e) => {
                        const val = e.target.value
                        setSplitCash(val)
                        const cashAmt = Math.max(0, Number(val || 0))
                        const cardAmt = Math.max(0, Number(splitCard || 0))
                        const remUpi = Math.max(0, Number((grandTotal - cashAmt - cardAmt).toFixed(2)))
                        setSplitUpi(remUpi > 0 ? String(remUpi) : '')
                      }}
                      placeholder="0"
                      style={{ width: '100%', marginTop: '4px', padding: '9px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '13.5px', fontWeight: 700 }}
                    />
                  </label>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                    UPI (₹)
                    <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={splitUpi}
                        onChange={(e) => setSplitUpi(e.target.value)}
                        placeholder="0"
                        style={{ flex: 1, minWidth: 0, padding: '9px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '13.5px', fontWeight: 700 }}
                      />
                      <button
                        type="button"
                        onClick={() => openUpiQrModal(Number(splitUpi || 0) || grandTotal)}
                        title="Generate UPI QR"
                        style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #5B2333', background: '#FBF3F5', color: '#5B2333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 800, fontSize: '12px' }}
                      >
                        <QrCode size={15} /> QR
                      </button>
                    </div>
                  </label>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                    Card (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={splitCard}
                      onChange={(e) => {
                        const val = e.target.value
                        setSplitCard(val)
                        const cardAmt = Math.max(0, Number(val || 0))
                        const cashAmt = Math.max(0, Number(splitCash || 0))
                        const remUpi = Math.max(0, Number((grandTotal - cashAmt - cardAmt).toFixed(2)))
                        setSplitUpi(remUpi > 0 ? String(remUpi) : '')
                      }}
                      placeholder="0"
                      style={{ width: '100%', marginTop: '4px', padding: '9px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '13.5px', fontWeight: 700 }}
                    />
                  </label>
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
        <div className="cart-drawer-overlay">
          <div className="product-modal" style={{ maxWidth: '420px', padding: '26px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <span style={{ fontSize: '2.3rem', display: 'block', marginBottom: '6px' }}>🎉</span>
            <span className="section-label">{completedData.holdBill ? 'BILL HELD & SENT TO KOT' : 'BILL SETTLED'}</span>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#101828', margin: '4px 0 12px' }}>
              {completedData.holdBill ? (completedData.kot?.kot_number || 'KOT Sent') : `Invoice ${completedData.invoice?.invoice_number}`}
            </h2>

            <div style={{ background: '#F8F9FB', border: '1px solid #EAECF0', padding: '12px', borderRadius: '12px', marginBottom: '14px', fontSize: '13px', textAlign: 'left' }}>
              <div><strong>Table / Type:</strong> {completedData.order?.table_or_token_no || tableNo || '—'} ({(completedData.order?.order_type || orderType || 'DINE_IN').replace(/_/g, ' ')})</div>
              <div><strong>Customer:</strong> {completedData.customer?.name || customerName || 'Walk-in Guest'}</div>
              <div><strong>Mobile:</strong> {completedData.customer?.mobile || customerMobile || '—'}</div>
              {Number(completedData.invoice?.royalty_points_earned || 0) > 0 && (
                <div style={{ color: '#15803D', fontWeight: 700, marginTop: '4px' }}>
                  👑 Earned +{completedData.invoice?.royalty_points_earned} Loyalty Points
                </div>
              )}
            </div>

            {completedData.customer?.mobile && completedData.customer.mobile !== '9999999999' && (
              <div style={{ background: '#ECFDF3', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '10px 12px', marginBottom: '14px', fontSize: '12.5px', textAlign: 'left', color: '#15803D' }}>
                <strong>Account Login:</strong> {completedData.customer.mobile} (Password: {completedData.customer.mobile})
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="pos-btn pos-btn--green"
                onClick={async () => {
                  const invNo = completedData.invoice?.invoice_number || completedData.order?.invoice_number
                  if (!invNo) return
                  const orderId = completedData.order?.id
                  const mode = completedData.holdBill
                    ? 'kot_only'
                    : isKotPrinted(orderId)
                    ? 'bills_only'
                    : 'all'
                  if (completedData.holdBill && orderId) {
                    markKotPrinted(orderId)
                    saveKotPrintedItems(
                      orderId,
                      completedData.currentCartSnapshot || completedData.order?.items || []
                    )
                  }
                  const deltaKot = completedData.holdBill ? completedData.kotItemsOverride : null
                  if (isPrinterConnected()) {
                    try {
                      const invData = await apiRequest(`/orders/invoice/${invNo}`)
                      await printInvoiceDirect(invData, { printMode: mode, kotItemsOverride: deltaKot })
                      if (!completedData.holdBill) {
                        setCompletedData(null)
                      }
                      return
                    } catch {
                      // fallback to modal print
                    }
                  }
                  setKotItemsOverride(deltaKot || null)
                  setInvoicePrintMode(mode)
                  setAutoPrintInvoice(true)
                  setActiveInvoiceNumber(invNo)
                  setCompletedData(null)
                }}
              >
                <Printer size={14} /> {completedData.holdBill ? 'Print KOT' : 'Print Receipt'}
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
        <div className="pos-pay-overlay">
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
                      background: bill._isHold || bill.payment_status === 'PENDING' ? '#FBF3F5' : '#FFFFFF',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13px', color: '#101828' }}>{bill.order_number}</strong>
                        {bill.table_or_token_no && (
                          <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: '#FBF3F5', color: '#5B2333', border: '1px solid #E6C5CE' }}>
                            🪑 {bill.table_or_token_no}
                          </span>
                        )}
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
        <div className="cart-drawer-overlay" style={{ alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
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
                        border: needsAccept ? '1.5px solid #5B2333' : '1px solid #EAECF0',
                        borderRadius: '14px',
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        background: needsAccept ? '#FBF3F5' : '#FFFFFF',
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
                        {ord.status === 'CANCELLED' && ord.rejection_reason && (
                          <div style={{ fontSize: '11.5px', color: '#DC2626', fontWeight: 700, marginTop: '4px' }}>
                            Rejected Reason: {ord.rejection_reason}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {needsAccept ? (
                          <>
                            <button
                              type="button"
                              className="pos-btn pos-btn--green"
                              style={{ padding: '7px 12px', fontSize: '12px' }}
                              onClick={() => acceptOnlineOrderToKot(ord)}
                            >
                              ✓ Accept &amp; Send to KOT
                            </button>
                            <button
                              type="button"
                              className="pos-action-pill"
                              style={{ padding: '7px 11px', fontSize: '12px', background: '#FEF2F2', borderColor: '#FECACA', color: '#DC2626', fontWeight: 700 }}
                              onClick={() => {
                                setRejectOnlineTarget(ord)
                                setRejectOnlineReason('')
                              }}
                            >
                              ✕ Reject
                            </button>
                          </>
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

      {/* Split Quantity Popup Form (Top-anchored so tablet keyboard never pushes it off screen) */}
      {splitModalItem && (
        <div className="pos-pay-overlay pos-pay-overlay--top" onClick={() => setSplitModalItem(null)}>
          <div
            className="pos-pay-modal"
            style={{ maxWidth: '380px', padding: '20px', borderRadius: '16px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                Split Quantity
              </h3>
              <button
                type="button"
                onClick={() => setSplitModalItem(null)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#667085' }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#475467' }}>
              Split units of <strong>{splitModalItem.item.name}</strong> into a separate line (max{' '}
              {Math.max(1, splitModalItem.item.quantity - 1)}):
            </p>
            <form onSubmit={confirmSplitQuantity} style={{ display: 'grid', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {Array.from({ length: Math.min(Math.max(1, splitModalItem.item.quantity - 1), 6) }, (_, idx) => idx + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSplitQtyInput(String(n))}
                    className={`pos-action-pill ${Number(splitQtyInput) === n ? 'pos-action-pill--primary' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={Math.max(1, splitModalItem.item.quantity - 1)}
                value={splitQtyInput}
                onChange={(e) => setSplitQtyInput(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid #D0D5DD',
                  fontSize: '14px',
                  fontWeight: 700,
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  className="pos-action-pill"
                  onClick={() => setSplitModalItem(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pos-action-pill pos-action-pill--primary"
                >
                  Split Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Split Payment Popup (Vertical one-by-one fields) */}
      {splitPopupOpen && (
        <div className="pos-pay-overlay" onClick={() => setSplitPopupOpen(false)}>
          <div className="pos-pay-modal" style={{ maxWidth: '390px', padding: '20px', display: 'grid', gap: '14px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                  Split Payment
                </h3>
                <div style={{ fontSize: '12px', color: '#475467', fontWeight: 700, marginTop: '2px' }}>
                  {orderType === 'DINE_IN' ? `🪑 ${tableNo} • ` : `${orderType} • `}
                  Bill Total: <strong style={{ color: '#5B2333' }}>{formatPrice(grandTotal)}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSplitPopupOpen(false)}
                style={{ border: 'none', background: '#F2F4F7', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                Cash (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  placeholder="0"
                  value={splitCash}
                  onChange={(e) => {
                    const val = e.target.value
                    setSplitCash(val)
                    const cashAmt = Math.max(0, Number(val || 0))
                    const cardAmt = Math.max(0, Number(splitCard || 0))
                    const remUpi = Math.max(0, Number((grandTotal - cashAmt - cardAmt).toFixed(2)))
                    setSplitUpi(remUpi > 0 ? String(remUpi) : '')
                  }}
                  style={{ width: '100%', marginTop: '4px', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '14px', fontWeight: 700 }}
                />
              </label>

              <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                UPI (₹)
                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={splitUpi}
                    onChange={(e) => setSplitUpi(e.target.value)}
                    style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '14px', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    onClick={() => openUpiQrModal(Number(splitUpi || 0) || grandTotal)}
                    title="Generate UPI QR for remaining UPI amount"
                    style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #5B2333', background: '#FBF3F5', color: '#5B2333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 800, fontSize: '12px' }}
                  >
                    <QrCode size={16} /> QR
                  </button>
                </div>
              </label>

              <label style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                Card (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={splitCard}
                  onChange={(e) => {
                    const val = e.target.value
                    setSplitCard(val)
                    const cardAmt = Math.max(0, Number(val || 0))
                    const cashAmt = Math.max(0, Number(splitCash || 0))
                    const remUpi = Math.max(0, Number((grandTotal - cashAmt - cardAmt).toFixed(2)))
                    setSplitUpi(remUpi > 0 ? String(remUpi) : '')
                  }}
                  style={{ width: '100%', marginTop: '4px', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D0D5DD', fontSize: '14px', fontWeight: 700 }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', background: '#F9FAFB', border: '1px solid #EAECF0', fontSize: '12px', fontWeight: 700, color: Math.abs(splitBalance) <= 0.01 ? '#15803D' : '#DC2626' }}>
              <span>Entered: {formatPrice(splitTotal)}</span>
              <span>{Math.abs(splitBalance) <= 0.01 ? '✓ Matched' : `Balance: ${formatPrice(splitBalance)}`}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="pos-action-pill"
                style={{ justifyContent: 'center', padding: '10px' }}
                onClick={() => setSplitPopupOpen(false)}
              >
                Save Split
              </button>
              <button
                type="button"
                disabled={submitting || cartItems.length === 0 || Math.abs(splitBalance) > 0.01}
                className="pos-btn pos-btn--orange"
                style={{ padding: '10px', fontSize: '12.5px' }}
                onClick={() => {
                  setSplitPopupOpen(false)
                  handleCheckoutBill({ holdBill: false, quickPrint: true })
                }}
              >
                <Printer size={14} /> Complete &amp; Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Online Order Reason Modal */}
      {rejectOnlineTarget && (
        <div className="pos-pay-overlay">
          <div className="pos-pay-modal" style={{ maxWidth: '400px', padding: '20px', display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                Reject {rejectOnlineTarget.order_number}
              </h3>
              <button
                type="button"
                onClick={() => setRejectOnlineTarget(null)}
                disabled={rejectOnlineLoading}
                style={{ border: '1px solid #EAECF0', background: '#F9FAFB', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['Item out of stock', 'Shop closing soon', 'Delivery area unavailable'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectOnlineReason(preset)}
                  className={`pos-action-pill ${rejectOnlineReason === preset ? 'pos-action-pill--primary' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '11px' }}
                >
                  {preset}
                </button>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const reason = rejectOnlineReason.trim()
                if (!reason) return
                try {
                  setRejectOnlineLoading(true)
                  await apiRequest(`/admin/orders/${rejectOnlineTarget.id}/status`, {
                    method: 'PATCH',
                    isAdmin: true,
                    body: { status: 'CANCELLED', rejectionReason: reason },
                  })
                  setRejectOnlineTarget(null)
                  setRejectOnlineReason('')
                  window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
                  await loadOnlineOrders(false)
      window.dispatchEvent(new Event('chocodor:refresh-nav-badges'))
                } catch (err) {
                  alert(`Reject failed: ${err.message}`)
                } finally {
                  setRejectOnlineLoading(false)
                }
              }}
              style={{ display: 'grid', gap: '10px' }}
            >
              <textarea
                rows={3}
                required
                value={rejectOnlineReason}
                onChange={(e) => setRejectOnlineReason(e.target.value)}
                placeholder="Enter reason for rejecting this online order..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #D0D5DD', fontSize: '13px', fontFamily: 'inherit' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="pos-action-pill" onClick={() => setRejectOnlineTarget(null)} disabled={rejectOnlineLoading}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pos-action-pill"
                  disabled={rejectOnlineLoading}
                  style={{ background: '#DC2626', borderColor: '#DC2626', color: '#FFFFFF', fontWeight: 800 }}
                >
                  {rejectOnlineLoading ? 'Rejecting...' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPI QR Code Generator Modal */}
      {upiQrOpen && (
        <div className="pos-pay-overlay" style={{ zIndex: 430 }}>
          <div className="pos-pay-modal" style={{ maxWidth: '390px', padding: '20px', display: 'grid', gap: '12px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                📱 Scan &amp; Pay UPI QR
              </h3>
              <button
                type="button"
                onClick={() => setUpiQrOpen(false)}
                style={{ border: '1px solid #EAECF0', background: '#F9FAFB', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {POS_UPI_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => openUpiQrModal(upiQrAmount, id)}
                  className={`pos-action-pill ${upiQrId === id ? 'pos-action-pill--primary' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '11.5px', fontWeight: 800 }}
                >
                  {id}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '22px', fontWeight: 900, color: '#5B2333' }}>
              {formatPrice(upiQrAmount)}
            </div>

            {upiQrLoading ? (
              <div style={{ padding: '40px 0', color: '#667085', fontSize: '13px' }}>Generating QR...</div>
            ) : upiQrData?.qrImage ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <img
                  src={upiQrData.qrImage}
                  alt="UPI Payment QR"
                  style={{ width: '210px', height: '210px', borderRadius: '14px', border: '1px solid #EAECF0', padding: '8px', background: '#FFFFFF' }}
                />
                <span style={{ fontSize: '11.5px', color: '#475467', fontWeight: 700 }}>{upiQrId}</span>
              </div>
            ) : null}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '8px' }}>
              <button type="button" className="pos-action-pill" style={{ justifyContent: 'center' }} onClick={() => setUpiQrOpen(false)}>
                Close
              </button>
              <button
                type="button"
                className="pos-btn pos-btn--orange"
                disabled={submitting}
                onClick={() => {
                  setUpiQrOpen(false)
                  if (!isSplitPayment) setPaymentMethod('UPI')
                  handleCheckoutBill({ holdBill: false, quickPrint: true, overrideMethod: isSplitPayment ? 'SPLIT' : 'UPI' })
                }}
              >
                ✓ Paid &amp; Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Printing Modal */}
      {activeInvoiceNumber && (
        <Suspense fallback={null}>
          <InvoiceModal
            invoiceNumber={activeInvoiceNumber}
            autoPrint={autoPrintInvoice}
            printMode={invoicePrintMode}
            kotItemsOverride={kotItemsOverride}
            onClose={() => {
              setActiveInvoiceNumber(null)
              setAutoPrintInvoice(false)
              setInvoicePrintMode('all')
              setKotItemsOverride(null)
            }}
          />
        </Suspense>
      )}

      {printerModalOpen && (
        <Suspense fallback={null}>
          <ThermalPrinterModal
            open={printerModalOpen}
            onClose={() => setPrinterModalOpen(false)}
            onConnected={() => setPrinterReady(isPrinterConnected())}
          />
        </Suspense>
      )}
    </div>
  )
}
