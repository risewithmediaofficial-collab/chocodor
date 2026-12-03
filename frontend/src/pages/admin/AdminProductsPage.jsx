import { useState, useEffect } from 'react'
import { apiRequest } from '../../api/client'
import { formatPrice } from '../../data/content'
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock'
import ConfirmModal from '../../components/ConfirmModal'

import { PRODUCTS, CATEGORIES } from '../../data/products'

// Curated High-Res Dessert Image Library for One-Click Admin Selection
const IMAGE_LIBRARY = [
  { name: 'Artisanal Assortment', url: '/images/hero_chocolate.jpg' },
  { name: 'Dark Truffle Stack', url: '/images/chocolate_truffles_stack_1786684830986.jpg' },
  { name: 'Luxury Gift Box', url: '/images/chocolate_gift_box_1786684802545.jpg' },
  { name: 'Dark Chocolate Bar', url: '/images/chocolate_bar.jpg' },
  { name: 'Kitchen Showcase', url: '/images/chocolatier_kitchen_1786684770776.jpg' },
  { name: 'Master Chocolatier', url: '/images/master_chocolatier.jpg' },
]

export default function AdminProductsPage() {
  const [products, setProducts] = useState(PRODUCTS)
  const [categoriesList, setCategoriesList] = useState(CATEGORIES)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [todayMenuFilter, setTodayMenuFilter] = useState('ALL') // 'ALL' | 'ACTIVE_TODAY' | 'UNAVAILABLE'
  const [saveMsg, setSaveMsg] = useState('')

  // Product Modal State (Add or Edit)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [catNameInput, setCatNameInput] = useState('')
  const [catColorInput, setCatColorInput] = useState('#FFE8D6')
  const [catSaving, setCatSaving] = useState(false)
  const [confirmCatDelete, setConfirmCatDelete] = useState(null)
  const [deletingCat, setDeletingCat] = useState(false)
  const [confirmProdDelete, setConfirmProdDelete] = useState(null)
  const [deletingProd, setDeletingProd] = useState(false)
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false)
  useBodyScrollLock(isModalOpen || catModalOpen)
  const [editingProduct, setEditingProduct] = useState(null) // null = create new

  // Form Fields
  const [formName, setFormName] = useState('')
  const [formCategoryId, setFormCategoryId] = useState('')
  const [formPrice, setFormPrice] = useState('')
  const [formMakingCost, setFormMakingCost] = useState('')
  const [formParcelCost, setFormParcelCost] = useState('')
  const [formTakeawayExtraCost, setFormTakeawayExtraCost] = useState('')
  const [formPoints, setFormPoints] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formBadge, setFormBadge] = useState('')
  const [formImage, setFormImage] = useState('/images/hero_chocolate.jpg')
  const [formIngredients, setFormIngredients] = useState('')
  const [formDietary, setFormDietary] = useState('100% Vegetarian, Eggless')
  const [formServing, setFormServing] = useState('')
  const [formPrepTime, setFormPrepTime] = useState('15–20 mins')
  const [formPortion, setFormPortion] = useState('Serves 1–2')
  const [formAvailable, setFormAvailable] = useState(true)
  const [formFeatured, setFormFeatured] = useState(false)
  const [formBestseller, setFormBestseller] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Raw Materials for Making & Packing
  const [rawMaterials, setRawMaterials] = useState([])
  const [formMakingMaterials, setFormMakingMaterials] = useState([]) // [{ materialId, quantity }]
  const [formPackingMaterials, setFormPackingMaterials] = useState([]) // [{ materialId, quantity }]
  const [pickMakingMatId, setPickMakingMatId] = useState('')
  const [pickMakingQty, setPickMakingQty] = useState('')
  const [pickPackingMatId, setPickPackingMatId] = useState('')
  const [pickPackingQty, setPickPackingQty] = useState('')
  const [showNewMatForm, setShowNewMatForm] = useState(false)
  const [newMatName, setNewMatName] = useState('')
  const [newMatUnit, setNewMatUnit] = useState('g')
  const [newMatStock, setNewMatStock] = useState('')
  const [newMatMinStock, setNewMatMinStock] = useState('')
  const [creatingMat, setCreatingMat] = useState(false)

  const loadData = async () => {
    try {
      const [data, catData, stockData] = await Promise.all([
        apiRequest('/admin/products', { isAdmin: true }),
        apiRequest('/products'),
        apiRequest('/admin/stock', { isAdmin: true }).catch(() => ({ materials: [] })),
      ])
      if (data && data.products && data.products.length > 0) {
        setProducts(data.products)
      }
      if (data?.categories?.length > 0) {
        setCategoriesList(data.categories)
      } else if (catData && catData.categories && catData.categories.length > 0) {
        setCategoriesList(catData.categories)
      }
      if (Array.isArray(stockData?.materials)) {
        setRawMaterials(stockData.materials)
        if (stockData.materials[0]?.id) {
          setPickMakingMatId((prev) => prev || stockData.materials[0].id)
          setPickPackingMatId((prev) => prev || stockData.materials[0].id)
        }
      }
    } catch (err) {
      console.warn('Backend unavailable, using rich static catalogue:', err.message)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const openAddCategoryModal = () => {
    setEditingCategory(null)
    setCatNameInput('')
    setCatColorInput('#FFE8D6')
    setCatModalOpen(true)
  }

  const openEditCategoryModal = (cat) => {
    setEditingCategory(cat)
    setCatNameInput(cat.name || '')
    setCatColorInput(cat.color || '#FFE8D6')
    setCatModalOpen(true)
  }

  const handleSaveCategory = async (e) => {
    e?.preventDefault()
    const cleanName = catNameInput.trim()
    if (!cleanName) return
    try {
      setCatSaving(true)
      if (editingCategory) {
        const res = await apiRequest(`/admin/categories/${editingCategory.id}`, {
          method: 'PATCH',
          isAdmin: true,
          body: { name: cleanName, color: catColorInput },
        })
        if (res?.category) {
          setCategoriesList((prev) => prev.map((c) => (c.id === editingCategory.id ? res.category : c)))
          setProducts((prev) => prev.map((p) => (p.categoryId === editingCategory.id ? { ...p, category: res.category.name } : p)))
          if (categoryFilter === editingCategory.name) setCategoryFilter(res.category.name)
        } else {
          await loadData()
        }
        setSaveMsg(`✓ Category "${cleanName}" updated!`)
      } else {
        const res = await apiRequest('/admin/categories', {
          method: 'POST',
          isAdmin: true,
          body: { name: cleanName, color: catColorInput },
        })
        if (res?.category) {
          setCategoriesList((prev) => [...prev, res.category])
          setFormCategoryId(res.category.id)
        } else {
          await loadData()
        }
        setSaveMsg(`✓ Category "${cleanName}" added!`)
      }
      setEditingCategory(null)
      setCatNameInput('')
      setCatModalOpen(false)
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err) {
      alert(`Failed to save category: ${err.message}`)
    } finally {
      setCatSaving(false)
    }
  }

  const executeDeleteCategory = async () => {
    if (!confirmCatDelete) return
    try {
      setDeletingCat(true)
      await apiRequest(`/admin/categories/${confirmCatDelete.id}`, {
        method: 'DELETE',
        isAdmin: true,
      })
      if (categoryFilter === confirmCatDelete.name) setCategoryFilter('ALL')
      setConfirmCatDelete(null)
      await loadData()
      setSaveMsg(`✓ Category "${confirmCatDelete.name}" deleted.`)
      setTimeout(() => setSaveMsg(''), 2500)
    } catch (err) {
      alert(err.message)
    } finally {
      setDeletingCat(false)
    }
  }

  const reorderCategoriesList = async (nextList) => {
    const normalized = nextList.map((c, idx) => ({ ...c, sortOrder: idx + 1 }))
    setCategoriesList(normalized)
    try {
      await apiRequest('/admin/categories/reorder', {
        method: 'PUT',
        isAdmin: true,
        body: { orderedIds: normalized.map((c) => c.id) },
      })
      setSaveMsg('✓ Category display order saved!')
      setTimeout(() => setSaveMsg(''), 2500)
    } catch (err) {
      alert(`Failed to save category order: ${err.message}`)
    }
  }

  const moveCategory = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= categoriesList.length) return
    const copy = [...categoriesList]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    reorderCategoriesList(copy)
  }

  const moveCategoryToSerial = (index, rawSerial) => {
    const serial = parseInt(rawSerial, 10)
    if (Number.isNaN(serial)) return
    const targetIndex = Math.min(Math.max(serial - 1, 0), categoriesList.length - 1)
    if (targetIndex === index) return
    const copy = [...categoriesList]
    const [moved] = copy.splice(index, 1)
    copy.splice(targetIndex, 0, moved)
    reorderCategoriesList(copy)
  }

  const persistProductOrder = async (nextFullProducts) => {
    const normalized = nextFullProducts.map((p, idx) => ({ ...p, sortOrder: idx + 1 }))
    setProducts(normalized)
    try {
      await apiRequest('/admin/products/reorder', {
        method: 'PUT',
        isAdmin: true,
        body: { orderedIds: normalized.map((p) => p.id) },
      })
      setSaveMsg('✓ Product display order saved!')
      setTimeout(() => setSaveMsg(''), 2500)
    } catch (err) {
      alert(`Failed to save product order: ${err.message}`)
    }
  }

  const moveProductInList = (productId, directionOrSerial, isSerial = false) => {
    // Reorder within the currently displayed subset (e.g., selected category) while preserving other items
    const subsetIds = filtered.map((p) => p.id)
    const currentSubIdx = subsetIds.indexOf(productId)
    if (currentSubIdx === -1) return

    let targetSubIdx = currentSubIdx
    if (isSerial) {
      const parsed = parseInt(directionOrSerial, 10)
      if (Number.isNaN(parsed)) return
      targetSubIdx = Math.min(Math.max(parsed - 1, 0), subsetIds.length - 1)
    } else {
      targetSubIdx = currentSubIdx + directionOrSerial
    }
    if (targetSubIdx < 0 || targetSubIdx >= subsetIds.length || targetSubIdx === currentSubIdx) return

    const reorderedSubset = [...subsetIds]
    const [movedId] = reorderedSubset.splice(currentSubIdx, 1)
    reorderedSubset.splice(targetSubIdx, 0, movedId)

    const subsetSet = new Set(subsetIds)
    const byId = Object.fromEntries(products.map((p) => [p.id, p]))
    let subCursor = 0
    const nextFull = products.map((p) => (subsetSet.has(p.id) ? byId[reorderedSubset[subCursor++]] : p))
    persistProductOrder(nextFull)
  }

  // Fast 1-Click Availability Toggle for Today's Menu
  const toggleTodayAvailability = async (p, e) => {
    if (e) e.stopPropagation()
    const newStatus = !p.isAvailable

    // Optimistic UI update
    setProducts((prev) =>
      prev.map((item) => (item.id === p.id ? { ...item, isAvailable: newStatus } : item))
    )

    try {
      await apiRequest(`/admin/products/${p.id}`, {
        method: 'PATCH',
        isAdmin: true,
        body: { isAvailable: newStatus },
      })
      setSaveMsg(`✓ "${p.name}" ${newStatus ? 'is now ACTIVE on Today\'s Menu' : 'is OFF Today\'s Menu'}.`)
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err) {
      alert(`Update failed: ${err.message}`)
      loadData()
    }
  }

  // Bulk Today's Menu Actions
  const handleBulkDailyMenu = async (action, categoryId = null, isAvailable = true) => {
    try {
      await apiRequest('/admin/products-daily-menu', {
        method: 'PATCH',
        isAdmin: true,
        body: { action, categoryId, isAvailable },
      })
      setSaveMsg(`✓ Today's Menu updated successfully!`)
      loadData()
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err) {
      alert(`Bulk update failed: ${err.message}`)
    }
  }

  const refreshRawMaterials = async () => {
    try {
      const stockData = await apiRequest('/admin/stock', { isAdmin: true })
      if (Array.isArray(stockData?.materials)) {
        setRawMaterials(stockData.materials)
        if (stockData.materials[0]?.id) {
          setPickMakingMatId((prev) => prev || stockData.materials[0].id)
          setPickPackingMatId((prev) => prev || stockData.materials[0].id)
        }
      }
    } catch {
      // ignore background refresh error
    }
  }

  const handleCreateRawMaterial = async () => {
    const cleanName = newMatName.trim()
    if (!cleanName) return alert('Please enter a raw material name')
    try {
      setCreatingMat(true)
      const res = await apiRequest('/admin/stock/materials', {
        method: 'POST',
        isAdmin: true,
        body: {
          name: cleanName,
          unit: newMatUnit,
          currentStock: newMatStock || 0,
          minStock: newMatMinStock || 0,
        },
      })
      const created = res?.material
      await refreshRawMaterials()
      if (created?.id) {
        setPickMakingMatId(created.id)
        setPickPackingMatId(created.id)
      }
      setNewMatName('')
      setNewMatStock('')
      setNewMatMinStock('')
      setShowNewMatForm(false)
    } catch (err) {
      alert(`Failed to add raw material: ${err.message}`)
    } finally {
      setCreatingMat(false)
    }
  }

  const openCreateModal = () => {
    refreshRawMaterials()
    setEditingProduct(null)
    setFormName('')
    setFormCategoryId(categoriesList[0]?.id || 'cat-1')
    setFormPrice('')
    setFormMakingCost('')
    setFormParcelCost('')
    setFormTakeawayExtraCost('')
    setFormPoints('')
    setFormDescription('')
    setFormBadge('')
    setFormImage(IMAGE_LIBRARY[0].url)
    setFormIngredients('Belgian Cocoa, Fresh Cream, Pure Butter, Cane Sugar, Roasted Nuts')
    setFormDietary('100% Vegetarian, Eggless')
    setFormServing('Best served warm. Enjoy within 24 hours of fresh boutique baking.')
    setFormPrepTime('15–20 mins')
    setFormPortion('Serves 1–2')
    setFormAvailable(true)
    setFormFeatured(false)
    setFormBestseller(false)
    setFormMakingMaterials([])
    setFormPackingMaterials([])
    setPickMakingQty('')
    setPickPackingQty('')
    setIsModalOpen(true)
    setSaveMsg('')
  }

  const openEditModal = (p) => {
    refreshRawMaterials()
    setEditingProduct(p)
    setFormName(p.name)
    setFormCategoryId(p.categoryId)
    setFormPrice(p.price)
    setFormMakingCost(p.makingCost ? String(p.makingCost) : '')
    setFormParcelCost(p.parcelCost ? String(p.parcelCost) : '')
    setFormTakeawayExtraCost(p.takeawayExtraCost ? String(p.takeawayExtraCost) : '')
    setFormPoints(p.royaltyPoints)
    setFormDescription(p.description || '')
    setFormBadge(p.badge || '')
    setFormImage(p.image || IMAGE_LIBRARY[0].url)
    setFormIngredients(p.ingredients || '')
    setFormDietary(p.dietaryInfo || '100% Vegetarian, Eggless')
    setFormServing(p.servingSuggestion || '')
    setFormPrepTime(p.preparationTime || '15–20 mins')
    setFormPortion(p.portionSize || 'Serves 1–2')
    setFormAvailable(p.isAvailable)
    setFormFeatured(p.isFeatured)
    setFormBestseller(p.isBestseller)
    setFormMakingMaterials(Array.isArray(p.makingMaterials) ? p.makingMaterials : [])
    setFormPackingMaterials(Array.isArray(p.packingMaterials) ? p.packingMaterials : [])
    setPickMakingQty('')
    setPickPackingQty('')
    setIsModalOpen(true)
    setSaveMsg('')
  }

  const handlePriceChange = (val) => {
    setFormPrice(val)
    if (!editingProduct && val && !isNaN(parseFloat(val))) {
      setFormPoints(Math.max(1, Math.round(parseFloat(val) * 0.08)))
    }
  }

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setFormImage(event.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const payload = {
        name: formName.trim(),
        categoryId: formCategoryId,
        price: parseFloat(formPrice),
        makingCost: parseFloat(formMakingCost) || 0,
        parcelCost: parseFloat(formParcelCost) || 0,
        takeawayExtraCost: parseFloat(formTakeawayExtraCost) || 0,
        royaltyPoints: parseInt(formPoints, 10),
        description: formDescription.trim(),
        badge: formBadge.trim(),
        image: formImage,
        ingredients: formIngredients.trim(),
        dietaryInfo: formDietary.trim(),
        servingSuggestion: formServing.trim(),
        preparationTime: formPrepTime.trim(),
        portionSize: formPortion.trim(),
        isAvailable: formAvailable,
        isFeatured: formFeatured,
        isBestseller: formBestseller,
        makingMaterials: formMakingMaterials,
        packingMaterials: formPackingMaterials,
      }

      if (editingProduct) {
        await apiRequest(`/admin/products/${editingProduct.id}`, {
          method: 'PATCH',
          isAdmin: true,
          body: payload,
        })
        setSaveMsg(`✓ Product "${formName}" updated successfully!`)
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          isAdmin: true,
          body: payload,
        })
        setSaveMsg(`✓ New product "${formName}" added successfully to store!`)
      }

      setIsModalOpen(false)
      loadData()
    } catch (err) {
      alert(`Operation failed: ${err.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (p) => {
    setConfirmProdDelete(p)
  }

  const executeDeleteProduct = async () => {
    if (!confirmProdDelete) return
    try {
      setDeletingProd(true)
      await apiRequest(`/admin/products/${confirmProdDelete.id}`, {
        method: 'DELETE',
        isAdmin: true,
      })
      setSaveMsg(`✓ Product "${confirmProdDelete.name}" deleted.`)
      setConfirmProdDelete(null)
      loadData()
    } catch (err) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeletingProd(false)
    }
  }

  const activeTodayCount = products.filter((p) => p.isAvailable).length
  const uniqueCategories = Array.from(new Set(products.map((p) => p.category)))

  const filtered = products.filter((p) => {
    const matchCat = categoryFilter === 'ALL' || p.category === categoryFilter
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase())
    const matchToday =
      todayMenuFilter === 'ALL' ||
      (todayMenuFilter === 'ACTIVE_TODAY' && p.isAvailable) ||
      (todayMenuFilter === 'UNAVAILABLE' && !p.isAvailable)
    return matchCat && matchSearch && matchToday
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', gap: '14px' }}>
      
      {/* ─── STATIC TOP SECTION (Header + Today's Menu Controls + Filters) ─── */}
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Header & Add Button */}
        <div className="pos-topbar">
          <div>
            <h1 className="pos-topbar__title">Daily Menu &amp; Products Manager</h1>
            <div className="pos-topbar__crumb">Dashboard &bull; Active Store Menu &amp; Loyalty Points</div>
          </div>

          <div className="pos-topbar__actions">
            <button
              type="button"
              className="pos-action-pill pos-action-pill--primary"
              onClick={openCreateModal}
            >
              + Add New Product
            </button>
          </div>
        </div>

        {saveMsg && (
          <div style={{ background: '#ECFDF3', border: '1px solid #BBF7D0', color: '#15803D', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, fontSize: '12.5px' }}>
            {saveMsg}
          </div>
        )}

        {/* ─── TODAY'S LIVE MENU CONTROLS ─── */}
        <div className="admin-card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid rgba(61,37,30,0.08)', paddingBottom: '10px', marginBottom: '10px' }}>
            <div style={{ minWidth: 0, flex: '1 1 240px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '1.1rem' }}>📅</span>
                <strong style={{ fontSize: '15px', color: 'var(--cocoa-dark)', lineHeight: 1.3 }}>
                  Today&apos;s Live Menu Selection
                </strong>
                <span style={{ background: '#E2F0E6', color: '#2E6F40', padding: '3px 10px', borderRadius: '999px', fontWeight: 800, fontSize: '11px', whiteSpace: 'nowrap' }}>
                  🟢 {activeTodayCount} / {products.length} Active Today
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '11.5px', lineHeight: 1.45, color: 'var(--text-muted)' }}>
                Enable or disable desserts for today. Changes take effect instantly across customer store &amp; POS.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="pos-action-pill"
                style={{ background: '#2E6F40', borderColor: '#2E6F40', color: '#FFFFFF', padding: '7px 14px', fontSize: '11.5px', fontWeight: 800, whiteSpace: 'nowrap' }}
                onClick={() => handleBulkDailyMenu('SET_ALL', null, true)}
              >
                ✓ Select All for Today
              </button>
              <button
                type="button"
                className="pos-action-pill"
                style={{ padding: '7px 14px', fontSize: '11.5px', fontWeight: 800, whiteSpace: 'nowrap' }}
                onClick={() => handleBulkDailyMenu('SET_ALL', null, false)}
              >
                ✕ Clear All / Deselect
              </button>
            </div>
          </div>

          {/* Category Quick Chips */}
          <div>
            <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--cocoa)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
              Quick Toggle Entire Category for Today:
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {categoriesList.map((cat) => {
                const catProds = products.filter((p) => p.categoryId === cat.id)
                const catActiveCount = catProds.filter((p) => p.isAvailable).length
                const isAllActive = catProds.length > 0 && catActiveCount === catProds.length

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleBulkDailyMenu('SET_CATEGORY', cat.id, !isAllActive)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 'var(--radius-pill)',
                      border: isAllActive ? '1px solid #2E6F40' : '1px solid rgba(61,37,30,0.15)',
                      background: isAllActive ? '#FAF0E4' : '#FFFFFF',
                      color: isAllActive ? 'var(--cocoa-dark)' : 'var(--text-muted)',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <span>{isAllActive ? '🟢' : '⚪'}</span>
                    <span>{cat.name} ({catActiveCount}/{catProds.length})</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Category Order & Click-to-Filter Panel (Collapsed by default) */}
        <div style={{ background: '#FFFFFF', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(61,37,30,0.1)', marginBottom: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: showCategoriesPanel ? '10px' : 0 }}>
            <div>
              <strong style={{ fontSize: '14px', color: 'var(--cocoa-dark)', display: 'block', lineHeight: 1.3 }}>
                📂 Categories &amp; POS Order ({categoriesList.length})
              </strong>
              <span style={{ fontSize: '11.5px', color: '#667085', display: 'block', marginTop: '2px' }}>
                {categoryFilter === 'ALL' ? 'Showing all categories' : `Filtered: ${categoryFilter}`} • Tap Show Categories to reorder, edit, or filter
              </span>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={openAddCategoryModal}
                className="pos-action-pill"
                style={{ padding: '5px 12px', fontSize: '11px', background: '#FBF3F5', borderColor: '#E6C5CE', color: '#5B2333', fontWeight: 800 }}
              >
                + Add Category
              </button>
              {categoryFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className="pos-action-pill"
                  style={{ padding: '5px 12px', fontSize: '11px' }}
                >
                  Clear Filter ({products.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCategoriesPanel((v) => !v)}
                className={`pos-action-pill ${showCategoriesPanel ? 'pos-action-pill--primary' : ''}`}
                style={{ padding: '5px 12px', fontSize: '11px', fontWeight: 800 }}
              >
                {showCategoriesPanel ? 'Hide Categories ▲' : `Show Categories (${categoriesList.length}) ▼`}
              </button>
            </div>
          </div>
          {showCategoriesPanel && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', maxHeight: '190px', overflowY: 'auto', paddingRight: '2px' }}>
            {categoriesList.map((cat, idx) => {
              const isSelected = categoryFilter === cat.name
              const catCount = products.filter((p) => p.categoryId === cat.id || p.category === cat.name).length
              return (
                <div
                  key={cat.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 8px',
                    borderRadius: '12px',
                    border: isSelected ? '1.5px solid #5B2333' : '1px solid rgba(61,37,30,0.15)',
                    background: isSelected ? '#FBF3F5' : '#FAF6F0',
                  }}
                >
                  <input
                    type="number"
                    min={1}
                    max={categoriesList.length}
                    defaultValue={idx + 1}
                    key={`${cat.id}-${idx}`}
                    title="Type serial order number & press Enter"
                    onBlur={(e) => moveCategoryToSerial(idx, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur()
                      }
                    }}
                    style={{
                      width: '38px',
                      padding: '2px 4px',
                      borderRadius: '6px',
                      border: '1px solid #D0D5DD',
                      textAlign: 'center',
                      fontSize: '11px',
                      fontWeight: 800,
                      background: '#FFFFFF',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setCategoryFilter(isSelected ? 'ALL' : cat.name)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: isSelected ? '#5B2333' : 'var(--cocoa-dark)',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      padding: '2px 4px',
                    }}
                  >
                    {cat.name} ({catCount})
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveCategory(idx, -1)}
                    title="Move category up"
                    style={{ border: '1px solid #E4E7EC', background: '#FFFFFF', borderRadius: '6px', padding: '2px 5px', fontSize: '11px', cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.4 : 1 }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === categoriesList.length - 1}
                    onClick={() => moveCategory(idx, 1)}
                    title="Move category down"
                    style={{ border: '1px solid #E4E7EC', background: '#FFFFFF', borderRadius: '6px', padding: '2px 5px', fontSize: '11px', cursor: idx === categoriesList.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === categoriesList.length - 1 ? 0.4 : 1 }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditCategoryModal(cat)}
                    title={`Edit ${cat.name}`}
                    style={{ border: '1px solid #E4E7EC', background: '#FFFFFF', color: '#344054', borderRadius: '6px', padding: '2px 6px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCatDelete({ ...cat, count: catCount })}
                    title={`Delete ${cat.name}`}
                    style={{ border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', borderRadius: '6px', padding: '2px 6px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
          )}
        </div>

        {/* Filter & Search Bar */}
        <div style={{ background: '#FFFFFF', padding: '12px 18px', borderRadius: '14px', border: '1px solid rgba(61,37,30,0.1)', marginBottom: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search product name, ingredients, or taste notes..."
            style={{ flex: '1 1 220px', padding: '8px 14px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '12px', fontFamily: 'inherit' }}
          />

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', width: '100%' }}>
            <button
              type="button"
              className={`pos-action-pill ${todayMenuFilter === 'ALL' ? 'pos-action-pill--primary' : ''}`}
              style={{ padding: '6px 12px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
              onClick={() => setTodayMenuFilter('ALL')}
            >
              All Items ({products.length})
            </button>
            <button
              type="button"
              className={`pos-action-pill ${todayMenuFilter === 'ACTIVE_TODAY' ? 'pos-action-pill--primary' : ''}`}
              style={{ padding: '6px 12px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
              onClick={() => setTodayMenuFilter('ACTIVE_TODAY')}
            >
              🟢 Active Today ({activeTodayCount})
            </button>
            <button
              type="button"
              className={`pos-action-pill ${todayMenuFilter === 'UNAVAILABLE' ? 'pos-action-pill--primary' : ''}`}
              style={{ padding: '6px 12px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
              onClick={() => setTodayMenuFilter('UNAVAILABLE')}
            >
              ⚪ Off Today ({products.length - activeTodayCount})
            </button>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: '8px 14px', borderRadius: 'var(--radius-pill)', border: '1px solid rgba(61,37,30,0.15)', fontSize: '12px', fontFamily: 'inherit', background: '#FFFFFF' }}
          >
            <option value="ALL">All Categories</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="pos-action-pill pos-action-pill--primary"
            style={{ padding: '8px 14px', fontSize: '12px', fontWeight: 800, whiteSpace: 'nowrap', marginLeft: 'auto' }}
          >
            + Add Product
          </button>
        </div>
      </div>

      {/* ─── SCROLLABLE PRODUCTS TABLE SECTION ─── */}
      <div className="table-responsive admin-scroll-panel admin-scroll-panel--lg" style={{ background: '#FFFFFF', borderRadius: '18px', border: '1px solid rgba(61,37,30,0.1)' }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading products...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>No products found matching your search.</div>
        ) : (
          <table className="admin-table" style={{ margin: 0, minWidth: '700px' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#FAF6F0', zIndex: 3, boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <tr>
                <th>Order #</th>
                <th>Dessert Item</th>
                <th>Category</th>
                <th>Dine-In Price</th>
                <th>Takeaway Extra</th>
                <th>Loyalty Points</th>
                <th>Today&apos;s Menu (1-Click Toggle)</th>
                <th>Dietary / Ingredients</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, idx) => (
                <tr key={p.id} style={{ opacity: p.isAvailable ? 1 : 0.65 }}>
                  <td>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="number"
                        min={1}
                        max={filtered.length}
                        defaultValue={idx + 1}
                        key={`${p.id}-ord-${idx}-${filtered.length}`}
                        title="Type serial number & press Enter"
                        onBlur={(e) => moveProductInList(p.id, e.target.value, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur()
                        }}
                        style={{
                          width: '42px',
                          padding: '4px',
                          borderRadius: '6px',
                          border: '1px solid #D0D5DD',
                          textAlign: 'center',
                          fontSize: '12px',
                          fontWeight: 800,
                        }}
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveProductInList(p.id, -1, false)}
                          title="Move up"
                          style={{ border: '1px solid #E4E7EC', background: '#FFFFFF', borderRadius: '4px', padding: '1px 5px', fontSize: '10px', lineHeight: 1.1, cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === filtered.length - 1}
                          onClick={() => moveProductInList(p.id, 1, false)}
                          title="Move down"
                          style={{ border: '1px solid #E4E7EC', background: '#FFFFFF', borderRadius: '4px', padding: '1px 5px', fontSize: '10px', lineHeight: 1.1, cursor: idx === filtered.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === filtered.length - 1 ? 0.35 : 1 }}
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  </td>
                  <td style={{ minWidth: '200px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <img
                        src={p.image}
                        alt={p.name}
                        style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: '10px', objectFit: 'cover', border: '1px solid rgba(61,37,30,0.1)' }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: '14px', color: 'var(--cocoa-dark)' }}>{p.name}</strong>
                        {p.badge && (
                          <span style={{ display: 'block', fontSize: '11px', color: 'var(--caramel)', fontWeight: 800 }}>
                            ★ {p.badge}
                          </span>
                        )}
                        <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)' }}>
                          {p.portionSize || 'Serves 1-2'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: 'var(--cocoa)' }}>{p.category}</span>
                  </td>
                  <td style={{ fontWeight: 800, fontSize: '14px' }}>{formatPrice(p.price)}</td>
                  <td style={{ fontWeight: 800, fontSize: '13px', color: Number(p.takeawayExtraCost || 0) > 0 ? '#2E6F40' : 'var(--text-muted)' }}>
                    {Number(p.takeawayExtraCost || 0) > 0 ? `+${formatPrice(p.takeawayExtraCost)}` : 'No extra'}
                  </td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap', background: '#FBF3F5', color: '#5B2333', padding: '4px 10px', borderRadius: '999px', fontWeight: 700, fontSize: '12px' }}>
                      👑 {p.royaltyPoints} pts
                    </span>
                  </td>
                  <td>
                    {/* 1-Click Toggle Button for Today's Menu */}
                    <button
                      type="button"
                      onClick={(e) => toggleTodayAvailability(p, e)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        border: p.isAvailable ? '1px solid #BBF7D0' : '1px solid #E4E7EC',
                        background: p.isAvailable ? '#ECFDF3' : '#F9FAFB',
                        color: p.isAvailable ? '#15803D' : '#667085',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        whiteSpace: 'nowrap',
                      }}
                      title="Click to toggle availability on customer website"
                    >
                      <span>{p.isAvailable ? '●' : '○'}</span>
                      <span>{p.isAvailable ? 'Active Today' : 'Off Today'}</span>
                    </button>
                  </td>
                  <td>
                    <div style={{ fontSize: '12px', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ color: '#2E6F40', fontWeight: 700 }}>{p.dietaryInfo || '100% Veg'}</span>
                      <br />
                      <span style={{ color: 'var(--text-muted)' }}>{p.ingredients || 'Belgian Cocoa'}</span>
                      {((p.makingMaterials?.length || 0) > 0 || (p.packingMaterials?.length || 0) > 0) && (
                        <div style={{ marginTop: '4px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {(p.makingMaterials?.length || 0) > 0 && (
                            <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#F2F4F7', color: '#344054' }}>
                              🥣 {p.makingMaterials.length} making
                            </span>
                          )}
                          {(p.packingMaterials?.length || 0) > 0 && (
                            <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#FBF3F5', color: '#5B2333' }}>
                              📦 {p.packingMaterials.length} packing
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        style={{ padding: '6px 12px', fontSize: '11px' }}
                        onClick={() => openEditModal(p)}
                      >
                        ✎ Edit Details
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm"
                        style={{ padding: '6px 10px', fontSize: '11px', background: 'rgba(186,27,27,0.1)', color: '#BA1B1B' }}
                        onClick={() => handleDelete(p)}
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="cart-drawer-overlay">
          <div
            className="product-modal admin-product-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="product-modal__close"
              onClick={() => setIsModalOpen(false)}
            >
              ✕
            </button>

            <div className="product-modal__content admin-product-modal__content">
              <span className="section-label">
                {editingProduct ? 'EDIT CONFECTIONERY PRODUCT' : 'CREATE NEW CONFECTIONERY PRODUCT'}
              </span>
              <h2 className="product-modal__title" style={{ fontSize: '1.5rem', marginBottom: '16px' }}>
                {editingProduct ? `Edit: ${editingProduct.name}` : 'New Dessert Master'}
              </h2>

              <form onSubmit={handleSubmit} className="admin-product-form" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                
                {/* 1. Basic Name, Category & Badge */}
                <div>
                  <label className="form-label">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Pistachio & Lotus Biscoff Salankatia"
                    className="form-input"
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label className="form-label" style={{ margin: 0 }}>Category *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setCatNameInput('')
                        setCatModalOpen(true)
                      }}
                      style={{ border: 'none', background: 'transparent', color: '#441825', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', padding: 0 }}
                    >
                      + New Category
                    </button>
                  </div>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="form-input"
                    style={{ background: '#FFFFFF' }}
                  >
                    {categoriesList.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label">Badge Tag (Optional)</label>
                  <input
                    type="text"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    placeholder="e.g. CHEF SPECIAL, BESTSELLER"
                    className="form-input"
                  />
                </div>

                {/* 2. Price, Making Cost, Parcel Cost & Loyalty Points */}
                <div>
                  <label className="form-label">Selling Price (₹) *</label>
                  <input
                    type="number"
                    step="1"
                    required
                    min="1"
                    value={formPrice}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    placeholder="e.g. 389"
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">Making Cost Expense (₹)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formMakingCost}
                    onChange={(e) => setFormMakingCost(e.target.value)}
                    placeholder="Enter making cost (e.g. 120)"
                    className="form-input"
                  />
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Recipe / making cost per item.</span>
                </div>

                <div>
                  <label className="form-label">Parcel Cost Expense (₹)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formParcelCost}
                    onChange={(e) => setFormParcelCost(e.target.value)}
                    placeholder="Enter parcel cost (e.g. 15)"
                    className="form-input"
                  />
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Box / bag cost on Parcel &amp; Delivery.</span>
                </div>

                <div>
                  <label className="form-label">Parcel Customer Extra (₹)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={formTakeawayExtraCost}
                    onChange={(e) => setFormTakeawayExtraCost(e.target.value)}
                    placeholder="Enter extra customer charge (e.g. 10)"
                    className="form-input"
                  />
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Extra charge billed to customer on Parcel.</span>
                </div>

                <div>
                  <label className="form-label">Loyalty Points Earned *</label>
                  <input
                    type="number"
                    step="1"
                    required
                    min="0"
                    value={formPoints}
                    onChange={(e) => setFormPoints(e.target.value)}
                    placeholder="e.g. 30"
                    className="form-input"
                  />
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Earned per unit sold.</span>
                </div>

                {/* 2B. Materials Required for Making & Packing */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#344054' }}>
                      Raw Materials ({rawMaterials.length} available)
                    </span>
                    <button
                      type="button"
                      className="pos-action-pill"
                      style={{ padding: '5px 10px', fontSize: '11.5px' }}
                      onClick={() => setShowNewMatForm((v) => !v)}
                    >
                      {showNewMatForm ? 'Close' : '+ Add New Raw Material'}
                    </button>
                  </div>

                  {showNewMatForm && (
                    <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '14px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 800, color: '#15803D' }}>Quick Add Raw Material (Also saves to Stock)</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: '8px' }}>
                        <input
                          type="text"
                          placeholder="Material name (e.g. Cocoa Powder, Box)"
                          value={newMatName}
                          onChange={(e) => setNewMatName(e.target.value)}
                          className="form-input"
                          style={{ background: '#FFFFFF', padding: '8px 10px', fontSize: '12px' }}
                        />
                        <select
                          value={newMatUnit}
                          onChange={(e) => setNewMatUnit(e.target.value)}
                          className="form-input"
                          style={{ background: '#FFFFFF', padding: '8px 8px', fontSize: '12px' }}
                        >
                          {['pcs', 'kg', 'g', 'ltr', 'ml', 'packet', 'box', 'bottle', 'tin', 'tray'].map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Opening stock (e.g. 500)"
                          value={newMatStock}
                          onChange={(e) => setNewMatStock(e.target.value)}
                          className="form-input"
                          style={{ background: '#FFFFFF', padding: '8px 10px', fontSize: '12px' }}
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Min alert (e.g. 50)"
                          value={newMatMinStock}
                          onChange={(e) => setNewMatMinStock(e.target.value)}
                          className="form-input"
                          style={{ background: '#FFFFFF', padding: '8px 10px', fontSize: '12px' }}
                        />
                        <button
                          type="button"
                          disabled={creatingMat}
                          onClick={handleCreateRawMaterial}
                          className="pos-btn pos-btn--green"
                          style={{ padding: '8px 12px', fontSize: '12px' }}
                        >
                          {creatingMat ? 'Saving...' : 'Save Material'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Making Materials */}
                  <div style={{ background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: '14px', padding: '14px' }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '8px' }}>
                      🥣 Materials Required for Making
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                      <select
                        className="form-input"
                        value={pickMakingMatId}
                        onChange={(e) => setPickMakingMatId(e.target.value)}
                        style={{ padding: '7px 8px', fontSize: '12px', background: '#FFFFFF' }}
                      >
                        {rawMaterials.length === 0 && <option value="">No materials</option>}
                        {rawMaterials.map((m) => (
                          <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        placeholder="Qty"
                        value={pickMakingQty}
                        onChange={(e) => setPickMakingQty(e.target.value)}
                        className="form-input"
                        style={{ padding: '7px 8px', fontSize: '12px', background: '#FFFFFF' }}
                      />
                      <button
                        type="button"
                        className="pos-action-pill pos-action-pill--primary"
                        style={{ padding: '6px 10px', fontSize: '11.5px' }}
                        onClick={() => {
                          const qty = Number(pickMakingQty)
                          if (!pickMakingMatId || !(qty > 0)) return
                          setFormMakingMaterials((prev) => {
                            const exists = prev.some((r) => r.materialId === pickMakingMatId)
                            return exists
                              ? prev.map((r) => (r.materialId === pickMakingMatId ? { ...r, quantity: qty } : r))
                              : [...prev, { materialId: pickMakingMatId, quantity: qty }]
                          })
                          setPickMakingQty('')
                        }}
                      >
                        + Add
                      </button>
                    </div>
                    {formMakingMaterials.length === 0 ? (
                      <div style={{ fontSize: '11.5px', color: '#667085' }}>No making materials selected.</div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {formMakingMaterials.map((row) => {
                          const mat = rawMaterials.find((m) => m.id === row.materialId)
                          return (
                            <span key={row.materialId} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#FFFFFF', border: '1px solid #EAECF0', borderRadius: '999px', padding: '3px 9px', fontSize: '11px', fontWeight: 700, color: '#101828' }}>
                              {mat?.name || row.materialId}: {row.quantity} {mat?.unit || ''}
                              <button type="button" onClick={() => setFormMakingMaterials((prev) => prev.filter((r) => r.materialId !== row.materialId))} style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontWeight: 800, padding: 0 }}>✕</button>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Packing Materials */}
                  <div style={{ background: '#FBF3F5', border: '1px solid #E6C5CE', borderRadius: '14px', padding: '14px' }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '8px' }}>
                      📦 Materials Required for Packing
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                      <select
                        className="form-input"
                        value={pickPackingMatId}
                        onChange={(e) => setPickPackingMatId(e.target.value)}
                        style={{ padding: '7px 8px', fontSize: '12px', background: '#FFFFFF' }}
                      >
                        {rawMaterials.length === 0 && <option value="">No materials</option>}
                        {rawMaterials.map((m) => (
                          <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        placeholder="Qty"
                        value={pickPackingQty}
                        onChange={(e) => setPickPackingQty(e.target.value)}
                        className="form-input"
                        style={{ padding: '7px 8px', fontSize: '12px', background: '#FFFFFF' }}
                      />
                      <button
                        type="button"
                        className="pos-action-pill pos-action-pill--primary"
                        style={{ padding: '6px 10px', fontSize: '11.5px' }}
                        onClick={() => {
                          const qty = Number(pickPackingQty)
                          if (!pickPackingMatId || !(qty > 0)) return
                          setFormPackingMaterials((prev) => {
                            const exists = prev.some((r) => r.materialId === pickPackingMatId)
                            return exists
                              ? prev.map((r) => (r.materialId === pickPackingMatId ? { ...r, quantity: qty } : r))
                              : [...prev, { materialId: pickPackingMatId, quantity: qty }]
                          })
                          setPickPackingQty('')
                        }}
                      >
                        + Add
                      </button>
                    </div>
                    {formPackingMaterials.length === 0 ? (
                      <div style={{ fontSize: '11.5px', color: '#667085' }}>Auto-deducted only on Parcel &amp; Delivery orders.</div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {formPackingMaterials.map((row) => {
                          const mat = rawMaterials.find((m) => m.id === row.materialId)
                          return (
                            <span key={row.materialId} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#FFFFFF', border: '1px solid #E6C5CE', borderRadius: '999px', padding: '3px 9px', fontSize: '11px', fontWeight: 700, color: '#5B2333' }}>
                              {mat?.name || row.materialId}: {row.quantity} {mat?.unit || ''}
                              <button type="button" onClick={() => setFormPackingMaterials((prev) => prev.filter((r) => r.materialId !== row.materialId))} style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontWeight: 800, padding: 0 }}>✕</button>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Image Selection & Upload */}
                <div style={{ background: '#FAF6F0', padding: '16px', borderRadius: '16px' }}>
                  <label className="form-label" style={{ marginBottom: '8px', display: 'block' }}>Product Image</label>
                  
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '12px' }}>
                    <img
                      src={formImage}
                      alt="Preview"
                      style={{ width: '64px', height: '64px', borderRadius: '12px', objectFit: 'cover', border: '2px solid var(--caramel)' }}
                    />
                    <div style={{ flex: 1 }}>
                      <input
                        type="text"
                        value={formImage}
                        onChange={(e) => setFormImage(e.target.value)}
                        placeholder="Image URL (e.g. /images/... or https://...)"
                        className="form-input"
                        style={{ fontSize: '12px', background: '#FFFFFF' }}
                      />
                    </div>
                  </div>

                  {/* File Upload Option */}
                  <div style={{ marginBottom: '12px', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-muted)', marginRight: '8px' }}>Or upload file from device:</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} style={{ fontSize: '12px' }} />
                  </div>
                </div>

                {/* 4. Description */}
                <div>
                  <label className="form-label">Description &amp; Taste Profile</label>
                  <textarea
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="e.g. Dual delight combining nutty roasted pistachio and spiced Lotus Biscoff spread over crispy filo layers."
                    rows={2}
                    className="form-input"
                    style={{ borderRadius: '12px', resize: 'none' }}
                  />
                </div>

                {/* 5. Extra Details: Ingredients, Dietary, Serving, Portion */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label className="form-label">Dietary Information</label>
                    <input
                      type="text"
                      value={formDietary}
                      onChange={(e) => setFormDietary(e.target.value)}
                      placeholder="e.g. 100% Vegetarian, Eggless"
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label className="form-label">Key Ingredients</label>
                    <input
                      type="text"
                      value={formIngredients}
                      onChange={(e) => setFormIngredients(e.target.value)}
                      placeholder="e.g. Belgian Cocoa, Pistachios, Butter"
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label className="form-label">Serving Suggestion / Pairing</label>
                    <input
                      type="text"
                      value={formServing}
                      onChange={(e) => setFormServing(e.target.value)}
                      placeholder="e.g. Best served warm with vanilla gelato"
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label className="form-label">Portion Size &amp; Prep Time</label>
                    <input
                      type="text"
                      value={formPortion}
                      onChange={(e) => setFormPortion(e.target.value)}
                      placeholder="e.g. Serves 1-2 • 15 mins"
                      className="form-input"
                    />
                  </div>
                </div>

                {/* 6. Availability & Featured Checkboxes */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 0' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formAvailable}
                      onChange={(e) => setFormAvailable(e.target.checked)}
                    />
                    Include in Today&apos;s Live Menu (Available for ordering)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formFeatured}
                      onChange={(e) => setFormFeatured(e.target.checked)}
                    />
                    Mark as Featured Creation on Home Page
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formBestseller}
                      onChange={(e) => setFormBestseller(e.target.checked)}
                    />
                    Mark as Bestseller
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn--gold btn--full"
                  style={{ padding: '14px', fontSize: '14px' }}
                >
                  {submitting ? 'Saving Product...' : editingProduct ? 'Update Product Details ✓' : 'Create & Publish Product →'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {catModalOpen && (
        <div className="pos-pay-overlay" style={{ zIndex: 420 }}>
          <div className="pos-pay-modal" style={{ maxWidth: '400px', padding: '20px', display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#101828' }}>
                {editingCategory ? `✏️ Edit Category` : '📂 Add New Category'}
              </h3>
              <button
                type="button"
                onClick={() => { setCatModalOpen(false); setEditingCategory(null) }}
                disabled={catSaving}
                style={{ border: '1px solid #EAECF0', background: '#F9FAFB', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCategory} style={{ display: 'grid', gap: '12px' }}>
              <div>
                <label className="form-label">Category Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={catNameInput}
                  onChange={(e) => setCatNameInput(e.target.value)}
                  placeholder="e.g. Milkshakes, Ice Creams, Combos"
                  className="form-input"
                />
              </div>
              <div>
                <label className="form-label">Tag Color</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="color"
                    value={catColorInput}
                    onChange={(e) => setCatColorInput(e.target.value)}
                    style={{ width: '44px', height: '34px', border: '1px solid #D0D5DD', borderRadius: '8px', padding: '2px', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '12px', color: '#667085' }}>{catColorInput}</span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="pos-action-pill" onClick={() => setCatModalOpen(false)} disabled={catSaving}>
                  Cancel
                </button>
                <button type="submit" className="pos-action-pill pos-action-pill--primary" disabled={catSaving}>
                  {catSaving ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmCatDelete)}
        title="Delete Category"
        message={
          confirmCatDelete
            ? confirmCatDelete.count > 0
              ? `Delete category "${confirmCatDelete.name}"? Its ${confirmCatDelete.count} product(s) will be moved to another category.`
              : `Delete category "${confirmCatDelete.name}"?`
            : ''
        }
        loading={deletingCat}
        onCancel={() => setConfirmCatDelete(null)}
        onConfirm={executeDeleteCategory}
      />

      <ConfirmModal
        open={Boolean(confirmProdDelete)}
        title="Delete Product"
        message={confirmProdDelete ? `Are you sure you want to permanently delete "${confirmProdDelete.name}"?` : ''}
        loading={deletingProd}
        onCancel={() => setConfirmProdDelete(null)}
        onConfirm={executeDeleteProduct}
      />
    </div>
  )
}
