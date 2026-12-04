import bcrypt from 'bcryptjs'
import {
  Admin,
  Category,
  Product,
  StoreSetting,
  Reward,
} from './index.js'

export async function seedDefaultData() {
  const now = new Date().toISOString()

  // 1. Seed Store Settings
  const deliverySetting = await StoreSetting.findOne({ key: 'delivery' })
  if (!deliverySetting) {
    await StoreSetting.create({
      key: 'delivery',
      value: { standardCharge: 40, freeThreshold: 500, enabled: true, minOrder: 0 },
      updated_at: now,
    })
  }

  const promoSetting = await StoreSetting.findOne({ key: 'promotions' })
  if (!promoSetting) {
    await StoreSetting.create({
      key: 'promotions',
      value: { firstOrderOfferEnabled: true, firstOrderDiscount: 20, minOrder: 0 },
      updated_at: now,
    })
  }

  const bizSetting = await StoreSetting.findOne({ key: 'business' })
  const officialBizData = {
    name: "Choco D'or",
    tagline: "A Little Luxury In Every Bite",
    location: "Krishnagiri",
    phone: "+91 7200121907",
    email: "contact@chocodor.com",
    address: "Royakottai flyover, near SBI Bank, Londenpet, Krishnagiri, Bayanapalli, Tamil Nadu 635001",
    enableGst: false,
    gst: "33ADEPA2229C2ZG",
    fssai: "22418107000384",
  }

  if (!bizSetting) {
    await StoreSetting.create({
      key: 'business',
      value: officialBizData,
      updated_at: now,
    })
  } else {
    await StoreSetting.updateOne({ key: 'business' }, { value: officialBizData, updated_at: now })
  }

  // 2. Seed Admin & Staff Accounts
  const adminCheck = await Admin.findOne({ email: 'admin@chocodor.com' })
  if (!adminCheck) {
    const passwordHash = bcrypt.hashSync('chocodor2026', 10)
    await Admin.create({
      id: 'admin-1',
      name: "Choco D'or Admin",
      email: 'admin@chocodor.com',
      password_hash: passwordHash,
      role: 'SUPER_ADMIN',
      pin: '1234',
      created_at: now,
    })
  }

  // Remove legacy default Billing Counter 1 & Kitchen Display Station accounts
  await Admin.deleteMany({
    id: { $in: ['staff-pos-1', 'staff-kitchen-1'] },
    email: { $in: ['pos@chocodor.com', 'kitchen@chocodor.com'] },
  })

  // 3. Seed Categories
  const categoryCount = await Category.countDocuments()
  if (categoryCount === 0) {
    const initialCategories = [
      { id: 'cat-1', slug: 'lalban', name: 'Lalban', color: '#C9B8D9', sort_order: 1, is_active: 1 },
      { id: 'cat-2', slug: 'waffles', name: 'Waffles', color: '#F0C14B', sort_order: 2, is_active: 1 },
      { id: 'cat-3', slug: 'mini-pancakes', name: 'Mini Pancakes', color: '#A8C4D9', sort_order: 3, is_active: 1 },
      { id: 'cat-4', slug: 'brownies', name: 'Brownies', color: '#E8A060', sort_order: 4, is_active: 1 },
      { id: 'cat-5', slug: 'bomboloni', name: 'Bomboloni', color: '#C4BFB8', sort_order: 5, is_active: 1 },
      { id: 'cat-6', slug: 'cakes', name: 'Cakes', color: '#F9D5A7', sort_order: 6, is_active: 1 },
      { id: 'cat-7', slug: 'cheesecake', name: 'Cheese Cake', color: '#FBE4B8', sort_order: 7, is_active: 1 },
      { id: 'cat-8', slug: 'tiramisu', name: 'Tiramisu', color: '#D6C0B3', sort_order: 8, is_active: 1 },
      { id: 'cat-9', slug: 'buns', name: 'Buns', color: '#E8D5BD', sort_order: 9, is_active: 1 },
      { id: 'cat-10', slug: 'tresleches', name: 'Tresleches', color: '#D4E2D4', sort_order: 10, is_active: 1 },
    ]

    await Category.insertMany(initialCategories)
  }

  // 4. Seed 43 Official Krishnagiri Menu Products
  const productCount = await Product.countDocuments()
  if (productCount === 0) {
    const initialProducts = [
      // 1. Lalban
      { id: 'p-1', category_id: 'cat-1', name: 'Pistachio Salankatia', price: 359, royalty_points: 25, badge: 'Popular', image: '/images/products/Pistachio_Salankatia.jpg', description: 'Signature crispy pastry layered with rich pistachio cream and crushed roasted pistachios.', is_featured: 1, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-2', category_id: 'cat-1', name: 'Biscoff Salankatia', price: 359, royalty_points: 25, badge: 'Bestseller', image: '/images/products/Biscoff_Salankatia.jpg', description: 'Decadent layered Salankatia drenched in caramelized Lotus Biscoff spread and cookie crumbs.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-3', category_id: 'cat-1', name: 'Nutella Salankatia', price: 359, royalty_points: 25, badge: 'Signature', image: '/images/products/Nutella_Salankatia.jpg', description: 'Golden flaky layers filled and drizzled generously with authentic creamy Nutella.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-4', category_id: 'cat-1', name: 'Pistachio + Biscoff Salankatia', price: 389, royalty_points: 30, badge: 'Chef Special', image: '/images/products/Pistachio_+_Biscoff_Salankatia.jpg', description: 'Dual delight combining nutty roasted pistachio and spiced Lotus Biscoff spread.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-5', category_id: 'cat-1', name: 'Pistachio + Nutella Salankatia', price: 389, royalty_points: 30, badge: 'Special', image: '/images/products/Pistachio_+_Nutella_Salankatia.jpg', description: 'A heavenly pairing of velvety Nutella hazelnut and rich pistachio cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-6', category_id: 'cat-1', name: 'Biscoff + Nutella Salankatia', price: 389, royalty_points: 30, badge: 'Must Try', image: '/images/products/Biscoff_+_Nutella_Salankatia.jpg', description: 'The ultimate indulgent combination of Lotus Biscoff crunch and creamy Nutella.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-7', category_id: 'cat-1', name: 'Pistachio + Biscoff + Nutella Salankatia', price: 399, royalty_points: 35, badge: 'Supreme', image: '/images/products/Pistachio_+_Biscoff_+_Nutella_Salankatia.jpg', description: 'Triple supreme loaded with Pistachio, Lotus Biscoff, and Nutella across flaky golden layers.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },

      // 2. Waffles
      { id: 'p-8', category_id: 'cat-2', name: 'Triple Chocolate Waffle', price: 169, royalty_points: 10, badge: 'Bestseller', image: '/images/products/Triple_Chocolate_Waffle.jpg', description: 'A waffle loaded with three layers of chocolate goodness, perfect for sweet cravings.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-9', category_id: 'cat-2', name: 'Lotus Biscoff Waffle', price: 229, royalty_points: 15, badge: 'Chef Pick', image: '/images/products/Lotus_Biscoff_Waffle.jpg', description: 'Vanilla waffle covered with white chocolate and lotus biscoff bits with famous biscoff icecream.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-10', category_id: 'cat-2', name: 'Oreo Waffle', price: 169, royalty_points: 10, badge: '', image: '/images/products/Oreo_Waffle.jpg', description: 'A warm, crispy waffle with the chocolate crunch of Oreo in every bite.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-11', category_id: 'cat-2', name: 'Kitkat Waffle', price: 169, royalty_points: 10, badge: '', image: '/images/products/Kitkat_Waffle.jpg', description: 'A crispy waffle topped with the chocolatey goodness of Kitkat, perfect for sweet cravings.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-12', category_id: 'cat-2', name: 'Nutty Nutella Waffle', price: 219, royalty_points: 15, badge: 'Popular', image: '/images/products/Nutty_Nutella_Waffle.jpg', description: 'A warm waffle loaded with creamy Nutella and a nutty hazelnut twist in every bite.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-13', category_id: 'cat-2', name: 'Butterscotch Waffle', price: 179, royalty_points: 10, badge: '', image: '/images/products/Butterscotch_Waffle.jpg', description: 'Soft and buttery waffle with a classic butterscotch twist for a sweet treat.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-14', category_id: 'cat-2', name: 'Dead By Chocolate', price: 169, royalty_points: 10, badge: 'Intense', image: '/images/products/Dead_By_Chocolate.jpg', description: 'Intense dark chocolate waffle infused with melted chocolate ganache and cocoa crunch.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-15', category_id: 'cat-2', name: 'White Choco Pistachio Waffle', price: 219, royalty_points: 15, badge: '', image: '/images/products/White_Choco_Pistachio_Waffle.jpg', description: 'Warm crispy waffle drenched in velvety white chocolate sauce and toasted pistachio slivers.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-16', category_id: 'cat-2', name: 'Kinder Joy Waffle', price: 229, royalty_points: 15, badge: '', image: '/images/products/Kinder_Joy_Waffle.jpg', description: 'Playful waffle topped with Kinder chocolate cream, crispy wafers, and sweet creamy drizzle.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-17', category_id: 'cat-2', name: 'Kiki & Oreo Cream Waffle', price: 229, royalty_points: 15, badge: '', image: '/images/products/Kiki_&_Oreo_Cream_Waffle.jpg', description: 'Crispy golden waffle topped with Oreo cookie crunch and signature velvety cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },

      // 3. Mini Pancakes
      { id: 'p-18', category_id: 'cat-3', name: 'Triple Chocolate', price: 139, royalty_points: 10, badge: 'Bestseller', image: '/images/products/Triple_Chocolate.jpg', description: 'A rich and satisfying chocolate treat for all the dessert lovers out there.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-19', category_id: 'cat-3', name: 'Lotus Biscoff Pancake', price: 219, royalty_points: 15, badge: 'Popular', image: '/images/products/Lotus_Biscoff_Pancake.jpg', description: 'Vanilla mini pancakes with lotus biscoff spread and cookie crumble.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-20', category_id: 'cat-3', name: 'Kitkat Pancake', price: 169, royalty_points: 10, badge: '', image: '/images/products/Kitkat_Pancake.jpg', description: 'Fluffy warm bite-sized mini pancakes topped with crushed Kitkat chocolate wafers.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-21', category_id: 'cat-3', name: 'Nutty Nutella Pancake', price: 199, royalty_points: 12, badge: '', image: '/images/products/Nutty_Nutella_Pancake.jpg', description: 'Warm mini pancakes smothered in rich Nutella and roasted chopped hazelnuts.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-22', category_id: 'cat-3', name: 'Butterscotch Pancake', price: 169, royalty_points: 10, badge: '', image: '/images/products/Butterscotch_Pancake.jpg', description: 'Fluffy mini pancakes drizzled with golden butterscotch sauce and crunchy praline.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-23', category_id: 'cat-3', name: 'Pistachio Pancake', price: 219, royalty_points: 15, badge: 'Special', image: '/images/products/Pistachio_Pancake.jpg', description: 'Bite-sized pancakes generously coated with smooth pistachio cream and roasted nuts.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-24', category_id: 'cat-3', name: 'White Choco Pistachio Pancake', price: 219, royalty_points: 15, badge: '', image: '/images/products/White_Choco_Pistachio_Pancake.jpg', description: 'Fluffy pancakes layered with melted white chocolate and aromatic pistachio crumbs.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-25', category_id: 'cat-3', name: 'Kinder Joy Pancake', price: 219, royalty_points: 15, badge: '', image: '/images/products/Kinder_Joy_Pancake.jpg', description: 'Fun mini pancake bites drenched in sweet Kinder milk and cocoa hazelnut cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },

      // 4. Brownies
      { id: 'p-26', category_id: 'cat-4', name: 'Brownie With Ice Cream', price: 149, royalty_points: 10, badge: 'Classic', image: '/images/products/Brownie_With_Ice_Cream.jpg', description: 'Fudgy, melt-in-mouth warm chocolate brownie served with a scoop of premium vanilla bean ice cream.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-27', category_id: 'cat-4', name: 'Triple Chocolate Brownie', price: 179, royalty_points: 12, badge: 'Bestseller', image: '/images/products/Triple_Chocolate_Brownie.jpg', description: 'Dense fudge brownie loaded with dark, milk, and white chocolate chunks for extreme chocolate craving.', is_featured: 1, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-28', category_id: 'cat-4', name: 'Sizzler Brownie', price: 249, royalty_points: 18, badge: 'Must Try', image: '/images/products/Sizzler_Brownie.jpg', description: 'Served sizzling hot on a cast-iron skillet with a scoop of ice cream and flowing hot chocolate fudge.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-29', category_id: 'cat-4', name: 'Nutella Brownie', price: 189, royalty_points: 12, badge: '', image: '/images/products/Nutella_Brownie.jpg', description: 'Warm baked chocolate brownie topped with thick creamy Nutella and crunchy hazelnuts.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-30', category_id: 'cat-4', name: 'Nutella Brownie Sizzler', price: 269, royalty_points: 20, badge: 'Special', image: '/images/products/Nutella_Brownie_Sizzler.jpg', description: 'Sizzling hot platter with fudgy brownie, vanilla ice cream, and bubbling hot Nutella glaze.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-31', category_id: 'cat-4', name: 'Lotus Biscoff Brownie', price: 189, royalty_points: 12, badge: 'Popular', image: '/images/products/Lotus_Biscoff_Brownie.jpg', description: 'Decadent chocolate brownie slathered with spiced Lotus Biscoff spread and biscuit crumb.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-32', category_id: 'cat-4', name: 'Lotus Biscoff Sizzler', price: 269, royalty_points: 20, badge: 'Chef Special', image: '/images/products/Lotus_Biscoff_Sizzler.jpg', description: 'The sensational sizzler experience combining hot caramelized Biscoff sauce and cool vanilla ice cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },

      // 5. Bomboloni
      { id: 'p-33', category_id: 'cat-5', name: 'Triple Chocolate Bomboloni', price: 149, royalty_points: 10, badge: 'Popular', image: '/images/products/Triple_Chocolate_Bomboloni.jpg', description: 'Italian filled doughnut coated in fine sugar and packed to the brim with rich chocolate custard.', is_featured: 1, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-34', category_id: 'cat-5', name: 'Nutella Bomboloni', price: 149, royalty_points: 10, badge: 'Bestseller', image: '/images/products/Nutella_Bomboloni.jpg', description: 'Fluffy golden Italian doughnut exploding with velvety authentic Nutella filling.', is_featured: 0, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-35', category_id: 'cat-5', name: 'Lotus Biscoff Bomboloni', price: 149, royalty_points: 10, badge: '', image: '/images/products/Lotus_Biscoff_Bomboloni.jpg', description: 'Pillowy soft Italian doughnut stuffed generously with smooth caramelized Biscoff cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-36', category_id: 'cat-5', name: 'Pistachio Bomboloni', price: 149, royalty_points: 10, badge: 'Signature', image: '/images/products/Pistachio_Bomboloni.jpg', description: 'Artisanal Italian doughnut filled with luxurious nutty Sicilian pistachio pastry cream.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },

      // 6. Cakes
      { id: 'p-37', category_id: 'cat-6', name: 'Matilda Cake', price: 239, royalty_points: 18, badge: 'Signature', image: '/images/products/Matilda_Cake.jpg', description: 'Inspired by the classic movie: ultra-rich, deeply decadent multi-layer chocolate fudge cake with silky chocolate ganache.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },

      // 7. Cheese Cake
      { id: 'p-38', category_id: 'cat-7', name: 'San Sebastian Cheese Cake', price: 259, royalty_points: 20, badge: 'Bestseller', image: '/images/products/San_Sebastian_Cheese_Cake.jpg', description: 'Authentic Basque burnt cheesecake with a caramelized, deeply roasted exterior and a molten, ultra-creamy center.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },

      // 8. Tiramisu
      { id: 'p-39', category_id: 'cat-8', name: 'Tiramisu', price: 249, royalty_points: 18, badge: 'Classic', image: '/images/products/Tiramisu.jpg', description: 'Classic Italian dessert crafted with espresso-soaked ladyfingers, velvety mascarpone cream, and Dutch cocoa dust.', is_featured: 1, is_bestseller: 0, is_available: 1, created_at: now },

      // 9. Buns
      { id: 'p-40', category_id: 'cat-9', name: 'Korean Cheese Bun', price: 129, royalty_points: 8, badge: 'Fresh Baked', image: '/images/products/Korean_Cheese_Bun.jpg', description: 'Freshly baked Korean cream cheese garlic bun drenched in savory herb butter with a creamy, rich center.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },

      // 10. Tresleches
      { id: 'p-41', category_id: 'cat-10', name: 'Pistachio Tresleches', price: 239, royalty_points: 18, badge: 'Popular', image: '/images/products/Pistachio_Tresleches.jpg', description: 'Spongy Mexican milk cake soaked in a rich three-milk pistachio bath, crowned with roasted pistachios.', is_featured: 1, is_bestseller: 0, is_available: 1, created_at: now },
      { id: 'p-42', category_id: 'cat-10', name: 'Lotus Biscoff Tresleches', price: 239, royalty_points: 18, badge: 'Bestseller', image: '/images/products/Lotus_Biscoff_Tresleches.jpg', description: 'Ultra-moist sponge cake soaked in spiced Biscoff-infused milk and finished with caramelized cream.', is_featured: 1, is_bestseller: 1, is_available: 1, created_at: now },
      { id: 'p-43', category_id: 'cat-10', name: 'Rose Tresleches', price: 219, royalty_points: 15, badge: 'Special', image: '/images/products/Rose_Tresleches.jpg', description: 'Delicately scented rose milk sponge infused with saffron, cardamom, and edible rose petals.', is_featured: 0, is_bestseller: 0, is_available: 1, created_at: now },
    ]

    await Product.insertMany(initialProducts)
  } else {
    // Keep existing p-40 updated to Korean Cheese Bun if currently Coffee Bun
    await Product.updateOne(
      { id: 'p-40' },
      {
        $set: {
          name: 'Korean Cheese Bun',
          image: '/images/products/Korean_Cheese_Bun.jpg',
          description: 'Freshly baked Korean cream cheese garlic bun drenched in savory herb butter with a creamy, rich center.',
        },
      }
    )
  }

  // Sync updated menu card prices & new menu items (Waffles, Croissant, Tiramisu, Cakes, Cheesecake, Mini Pancakes)
  const menuPriceSync = [
    ['p-8', { price: 119 }], // Triple Chocolate Waffle
    ['p-9', { name: 'Lotus Biscoff Waffle', price: 159 }],
    ['p-10', { price: 119 }], // Oreo Waffle
    ['p-11', { price: 119 }], // Kitkat Waffle
    ['p-12', { price: 149 }], // Nutty Nutella Waffle
    ['p-13', { price: 129 }], // Butterscotch Waffle
    ['p-14', { price: 119 }], // Dead By Chocolate
    ['p-15', { price: 149 }], // White Choco Pistachio Waffle
    ['p-16', { price: 159 }], // Kinder Joy Waffle
    ['p-17', { price: 159 }], // Kiki & Oreo Cream Waffle
    ['p-18', { name: 'Triple Chocolate Pancake', price: 99 }],
    ['p-19', { price: 149 }], // Lotus Biscoff Pancake
    ['p-20', { price: 119 }], // Kitkat Pancake
    ['p-21', { price: 139 }], // Nutty Nutella Pancake
    ['p-23', { name: 'Pistachio Nutella Pancake', price: 149 }],
    ['p-37', { price: 199 }], // Matilda Cake
    ['p-38', { name: 'Burnt Basque Cheesecake', price: 199 }],
    ['p-39', { name: 'OG Tiramisu', price: 179 }],
  ]
  await Promise.all(
    menuPriceSync.map(([id, fields]) => Product.updateOne({ id }, { $set: fields }))
  )

  // Ensure Croissant category exists
  let croissantCat = await Category.findOne({ slug: 'croissant' }).lean()
  if (!croissantCat) {
    croissantCat = await Category.create({
      id: 'cat-11',
      slug: 'croissant',
      name: 'Croissant',
      color: '#F4D7B5',
      sort_order: 11,
      is_active: 1,
    })
  }

  const newMenuItems = [
    { id: 'p-44', category_id: croissantCat.id, name: 'Pistachio Croissant', price: 199, royalty_points: 15, badge: 'New Arrival', image: '/images/products/Pistachio_Salankatia.jpg', description: 'Buttery croissant layered with pistachio paste, Nutella, crispy kunafa and fresh cream, topped with icing sugar.' },
    { id: 'p-45', category_id: croissantCat.id, name: 'Triple Chocolate Croissant', price: 179, royalty_points: 12, badge: 'New Arrival', image: '/images/products/Triple_Chocolate_Brownie.jpg', description: 'Served with vanilla ice cream, topped with triple chocolate drizzle.' },
    { id: 'p-46', category_id: 'cat-8', name: 'Blueberry Tiramisu', price: 189, royalty_points: 14, badge: '', image: '/images/products/Tiramisu.jpg', description: 'Creamy mascarpone tiramisu infused with blueberry compote.' },
    { id: 'p-47', category_id: 'cat-6', name: 'Cloud Cake', price: 179, royalty_points: 14, badge: 'New Arrival', image: '/images/products/Matilda_Cake.jpg', description: 'Light, fluffy cloud sponge cake with velvety cream.' },
    { id: 'p-48', category_id: 'cat-7', name: 'Lotus Biscoff Cheesecake', price: 169, royalty_points: 12, badge: 'Bestseller', image: '/images/products/San_Sebastian_Cheese_Cake.jpg', description: 'Creamy smooth cheesecake with a buttery Lotus Biscoff biscuit base.' },
    { id: 'p-49', category_id: 'cat-7', name: 'Chocolate Cheesecake', price: 169, royalty_points: 12, badge: '', image: '/images/products/San_Sebastian_Cheese_Cake.jpg', description: 'Creamy smooth chocolate cheesecake with a buttery biscuit base.' },
    { id: 'p-50', category_id: 'cat-7', name: 'Nutella Cheesecake', price: 169, royalty_points: 12, badge: '', image: '/images/products/San_Sebastian_Cheese_Cake.jpg', description: 'Creamy smooth cheesecake swirled with authentic Nutella.' },
    { id: 'p-51', category_id: 'cat-7', name: 'Blueberry Cheesecake', price: 169, royalty_points: 12, badge: '', image: '/images/products/San_Sebastian_Cheese_Cake.jpg', description: 'Creamy smooth cheesecake topped with rich blueberry compote.' },
    { id: 'p-52', category_id: 'cat-3', name: 'OreO Cookie Pancake', price: 119, royalty_points: 10, badge: '', image: '/images/products/Triple_Chocolate.jpg', description: 'Fluffy mini pancakes topped with crushed Oreo cookies and chocolate drizzle.' },
  ]
  for (const item of newMenuItems) {
    const exists = await Product.findOne({ $or: [{ id: item.id }, { name: item.name }] }).lean()
    if (!exists) {
      await Product.create({ ...item, is_available: 1, is_featured: 0, is_bestseller: 0, created_at: now })
    }
  }

  // 5. Seed Rewards Catalog
  // Sync Fried Chicken, Burgers, Loaded Fries, Sides, Thickshakes, Mojitos & Combo Offers
  const existingCats = await Category.find({}).lean()
  const usedCatIds = new Set(existingCats.map((c) => c.id))
  const findOrCreateCat = async (def) => {
    const match = existingCats.find(
      (c) =>
        String(c.slug || '').toLowerCase() === def.slug ||
        String(c.name || '').trim().toLowerCase() === def.name.toLowerCase() ||
        (def.aliases || []).includes(String(c.name || '').trim().toLowerCase())
    )
    if (match) return match.id
    let newId = def.id
    let seq = 18
    while (usedCatIds.has(newId)) {
      newId = `cat-${seq++}`
    }
    usedCatIds.add(newId)
    await Category.create({
      id: newId,
      slug: def.slug,
      name: def.name,
      color: def.color,
      sort_order: def.sort_order,
      is_active: 1,
    })
    return newId
  }

  const catFriedChicken = await findOrCreateCat({ id: 'cat-12', slug: 'fried-chicken', name: 'Fried Chicken', aliases: ['frid chicken'], color: '#F4C7A1', sort_order: 12 })
  const catChickenBurger = await findOrCreateCat({ id: 'cat-13', slug: 'chicken-burger', name: 'Chicken Burger', color: '#E8A060', sort_order: 13 })
  const catLoadedFries = await findOrCreateCat({ id: 'cat-14', slug: 'chicken-loaded-fries', name: 'Chicken Loaded Fries', color: '#F0C14B', sort_order: 14 })
  const catSides = await findOrCreateCat({ id: 'cat-15', slug: 'sides', name: 'Sides', color: '#FBE4B8', sort_order: 15 })
  const catThickshakes = await findOrCreateCat({ id: 'cat-16', slug: 'thickshakes', name: 'Thickshakes', color: '#D6C0B3', sort_order: 16 })
  const catMojitos = await findOrCreateCat({ id: 'cat-17', slug: 'mojitos', name: 'Mojitos', color: '#D4E2D4', sort_order: 17 })
  const catCombos = await findOrCreateCat({ id: 'cat-18', slug: 'combo-offers', name: 'Combo Offers', color: '#E6C5CE', sort_order: 18 })
  const catLondonStrawberry = await findOrCreateCat({ id: 'cat-19', slug: 'london-strawberry', name: 'London Strawberry', aliases: ['london strawberry'], color: '#F7C6D0', sort_order: 19 })
  const catLalban = await findOrCreateCat({ id: 'cat-1', slug: 'lalban', name: 'Lalban', aliases: ['laban'], color: '#C9B8D9', sort_order: 1 })
  const catBrownies = await findOrCreateCat({ id: 'cat-4', slug: 'brownies', name: 'Brownies', color: '#E8A060', sort_order: 4 })
  const catBomboloni = await findOrCreateCat({ id: 'cat-5', slug: 'bomboloni', name: 'Bomboloni', color: '#C4BFB8', sort_order: 5 })
  const catBuns = await findOrCreateCat({ id: 'cat-9', slug: 'buns', name: 'Buns', color: '#E8D5BD', sort_order: 9 })
  const catTresleches = await findOrCreateCat({ id: 'cat-10', slug: 'tresleches', name: 'Tresleches', aliases: ['tres leches'], color: '#D4E2D4', sort_order: 10 })

  // Sync official Dessert Menu Card (Brownies, Tres Leches, Buns, Bomboloni, Laban/Salankatia, London Strawberry)
  const officialDessertSync = [
    // Laban (Salankatia + Kabsa)
    { id: 'p-1', category_id: catLalban, name: 'Pistachio Salankatia', price: 249, royalty_points: 18, badge: 'Popular', image: '/images/products/Pistachio_Salankatia.jpg', description: 'Crispy outside, soft and syrupy inside (Served in 750g bowl).', portion_size: '750g Bowl' },
    { id: 'p-3', category_id: catLalban, name: 'Nutella Salankatia', price: 249, royalty_points: 18, badge: 'Signature', image: '/images/products/Nutella_Salankatia.jpg', description: 'Crispy outside, soft and syrupy inside (Served in 750g bowl).', portion_size: '750g Bowl' },
    { id: 'p-2', category_id: catLalban, name: 'Lotus Biscoff Salankatia', price: 249, royalty_points: 18, badge: 'Bestseller', image: '/images/products/Biscoff_Salankatia.jpg', description: 'Crispy outside, soft and syrupy inside (Served in 750g bowl).', portion_size: '750g Bowl' },
    { id: 'p-7', category_id: catLalban, name: 'Pistachio Nutella Lotus Salankatia', price: 279, royalty_points: 20, badge: 'Supreme', image: '/images/products/Pistachio_+_Biscoff_+_Nutella_Salankatia.jpg', description: 'Triple blend of Pistachio, Nutella, and Lotus Biscoff (750g bowl).', portion_size: '750g Bowl' },
    { id: 'p-73', category_id: catLalban, name: 'Kinder Bueno Salankatia', price: 299, royalty_points: 22, badge: 'New Arrival', image: '/images/products/Pistachio_+_Nutella_Salankatia.jpg', description: 'Crispy outside, soft and syrupy Kinder Bueno Salankatia (750g bowl).', portion_size: '750g Bowl' },
    { id: 'p-74', category_id: catLalban, name: 'Kabsa', price: 229, royalty_points: 18, badge: 'New Arrival', image: '/images/products/Biscoff_+_Nutella_Salankatia.jpg', description: 'Soft chocolate cake layered with pistachio cream, Nutella, crunchy kunafa and chocos with silky choco filling.', portion_size: '1 Bowl' },

    // Brownies
    { id: 'p-27', category_id: catBrownies, name: 'Triple Chocolate Brownie', price: 99, royalty_points: 8, badge: 'Bestseller', image: '/images/products/Triple_Chocolate_Brownie.jpg', description: 'Indulgent triple chocolate brownie with deep cocoa flavor and smooth texture.' },
    { id: 'p-26', category_id: catBrownies, name: 'Nuts Brownie', price: 99, royalty_points: 8, badge: 'Classic', image: '/images/products/Brownie_With_Ice_Cream.jpg', description: 'Indulgent chocolate brownie topped with crunchy roasted nuts.' },
    { id: 'p-28', category_id: catBrownies, name: 'KitKat Brownie', price: 99, royalty_points: 8, badge: '', image: '/images/products/Sizzler_Brownie.jpg', description: 'Rich fudgy chocolate brownie topped with crispy KitKat wafer chunks.' },
    { id: 'p-29', category_id: catBrownies, name: 'OreO Brownie', price: 99, royalty_points: 8, badge: '', image: '/images/products/Nutella_Brownie.jpg', description: 'Fudgy chocolate brownie loaded with crunchy OreO cookie pieces.' },
    { id: 'p-30', category_id: catBrownies, name: 'Biscoff d.Choco Brownie', price: 149, royalty_points: 12, badge: 'Special', image: '/images/products/Lotus_Biscoff_Brownie.jpg', description: 'Double chocolate brownie drenched in caramelized Lotus Biscoff spread.' },
    { id: 'p-31', category_id: catBrownies, name: 'Kinder Joy Bowl', price: 149, royalty_points: 12, badge: 'New Arrival', image: '/images/products/Nutella_Brownie_Sizzler.jpg', description: 'Warm brownie bowl topped with Kinder Joy cream and chocolate crunch.' },
    { id: 'p-32', category_id: catBrownies, name: 'ChocoTub Treat', price: 159, royalty_points: 12, badge: 'New Arrival', image: '/images/products/Lotus_Biscoff_Sizzler.jpg', description: 'Soft brownie served with vanilla ice cream, loaded with chocolate sauce, choco chips and crunchy nuts toppings.' },
    { id: 'p-75', category_id: catBrownies, name: 'Regular Tub (Brownie Tub)', price: 189, royalty_points: 15, badge: 'Tub', image: '/images/products/Triple_Chocolate_Brownie.jpg', description: 'Soft brownie cubes topped with rich chocolate sauce, crunchy KitKat and Kinder pieces.' },
    { id: 'p-76', category_id: catBrownies, name: 'Loaded Tub (Brownie Tub)', price: 299, royalty_points: 22, badge: 'Loaded', image: '/images/products/Triple_Chocolate_Brownie.jpg', description: 'Large tub of soft brownie cubes loaded with rich chocolate sauce, crunchy KitKat and Kinder pieces.' },

    // Tres Leches
    { id: 'p-42', category_id: catTresleches, name: 'Classic Tres Leches', price: 99, royalty_points: 8, badge: 'Classic', image: '/images/products/Lotus_Biscoff_Tresleches.jpg', description: 'Soft sponge cake soaked in three rich milks, topped with light whipped cream.' },
    { id: 'p-43', category_id: catTresleches, name: 'Rose Tres Leches', price: 99, royalty_points: 8, badge: 'Special', image: '/images/products/Rose_Tresleches.jpg', description: 'Soft sponge cake soaked in fragrant rose milk, topped with light whipped cream.' },
    { id: 'p-41', category_id: catTresleches, name: 'Pistachio Tres Leches', price: 119, royalty_points: 10, badge: 'Popular', image: '/images/products/Pistachio_Tresleches.jpg', description: 'Soft sponge cake soaked in rich pistachio three-milk bath, topped with whipped cream.' },

    // Buns
    { id: 'p-40', category_id: catBuns, name: 'Korean Cheese Bun', price: 99, royalty_points: 8, badge: 'Fresh Baked', image: '/images/products/Korean_Cheese_Bun.jpg', description: 'Soft, fluffy Korean cheese bun filled with creamy, melted cheese — sweet, savory, and irresistible!' },

    // Bomboloni
    { id: 'p-33', category_id: catBomboloni, name: 'Choco Bomboloni', price: 99, royalty_points: 8, badge: 'Popular', image: '/images/products/Triple_Chocolate_Bomboloni.jpg', description: 'Crispy outside, creamy chocolate inside — pure indulgence.' },
    { id: 'p-34', category_id: catBomboloni, name: 'Nutella Bomboloni', price: 129, royalty_points: 10, badge: 'Bestseller', image: '/images/products/Nutella_Bomboloni.jpg', description: 'Crispy outside, creamy Nutella inside — pure indulgence.' },
    { id: 'p-35', category_id: catBomboloni, name: 'Biscoff Bomboloni', price: 149, royalty_points: 12, badge: 'Signature', image: '/images/products/Lotus_Biscoff_Bomboloni.jpg', description: 'Crispy outside, creamy Lotus Biscoff inside — pure indulgence.' },

    // London Strawberry
    { id: 'p-77', category_id: catLondonStrawberry, name: 'London Strawberry (Regular)', price: 189, royalty_points: 15, badge: 'Popular', image: '/images/products/hero_chocolate.jpg', description: 'Fresh strawberries layered with rich melted Belgian chocolate.' },
    { id: 'p-78', category_id: catLondonStrawberry, name: 'London Strawberry (Loaded)', price: 249, royalty_points: 18, badge: 'Loaded', image: '/images/products/hero_chocolate.jpg', description: 'Fresh strawberries loaded generously with melted Belgian chocolate and toppings.' },
  ]

  for (const item of officialDessertSync) {
    const existing = await Product.findOne({
      $or: [
        { id: item.id },
        { name: { $regex: `^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
      ],
    }).lean()
    if (!existing) {
      await Product.create({
        ...item,
        slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        is_available: 1,
        is_featured: 0,
        is_bestseller: 0,
        created_at: now,
        updated_at: now,
      })
    } else {
      await Product.updateOne(
        { _id: existing._id },
        {
          $set: {
            category_id: item.category_id,
            name: item.name,
            price: item.price,
            royalty_points: item.royalty_points,
            badge: item.badge || '',
            description: item.description,
            is_available: 1,
            updated_at: now,
          },
        }
      )
    }
  }

  // Deactivate legacy items in those categories that are not on the official menu card
  await Product.updateMany(
    { id: { $in: ['p-4', 'p-5', 'p-6', 'p-22', 'p-24', 'p-25', 'p-36'] } },
    { $set: { is_available: 0, updated_at: now } }
  )

  // Enforce exact category sort_order (matching POSITEASY screenshot order, without Water Bottle) & ₹5 parcel extra
  const originalCategoryOrder = [
    ['Brownies', 1],
    ['Tresleches', 2],
    ['Buns', 3],
    ['Bomboloni', 4],
    ['Lalban', 5],
    ['Waffles', 6],
    ['London Strawberry', 7],
    ['Croissant', 8],
    ['Cakes', 9],
    ['Tiramisu', 10],
    ['Mini Pancakes', 11],
    ['Fried Chicken', 12],
    ['Chicken Burger', 13],
    ['Chicken Loaded Fries', 14],
    ['Sides', 15],
    ['Thickshakes', 16],
    ['Mojitos', 17],
    ['Combo Offers', 18],
    ['Cheese Cake', 19],
  ]
  for (const [catName, order] of originalCategoryOrder) {
    await Category.updateMany(
      { name: { $regex: `^${catName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
      { $set: { sort_order: order } }
    )
  }
  await Product.updateMany({}, { $set: { takeaway_extra_cost: 5, updated_at: now } })

  // Enforce exact item sort_order inside each category matching the 4 official menu pages
  const exactItemOrder = [
    // Lalban
    ['p-1', 'Pistachio Salankatia', 1],
    ['p-3', 'Nutella Salankatia', 2],
    ['p-2', 'Lotus Biscoff Salankatia', 3],
    ['p-7', 'Pistachio Nutella Lotus Salankatia', 4],
    ['p-73', 'Kinder Bueno Salankatia', 5],
    ['p-74', 'Kabsa', 6],
    // Waffles
    ['p-8', 'Triple Chocolate Waffle', 1],
    ['p-10', 'Oreo Waffle', 2],
    ['p-11', 'Kitkat Waffle', 3],
    ['p-14', 'Death By Chocolate Waffle', 4],
    ['p-13', 'Butterscotch Waffle', 5],
    ['p-12', 'Nutty Nutella Waffle', 6],
    ['p-15', 'White Choco Pistachio Waffle', 7],
    ['p-16', 'Kinder Joy Waffle', 8],
    ['p-17', 'Kiki & Oreo Cream Waffle', 9],
    ['p-9', 'Lotus Biscoff Waffle', 10],
    // Mini Pancakes
    ['p-18', 'Triple Chocolate Pancake', 1],
    ['p-52', 'OreO Cookie Pancake', 2],
    ['p-20', 'Kitkat Pancake', 3],
    ['p-21', 'Nutty Nutella Pancake', 4],
    ['p-23', 'Pistachio Nutella Pancake', 5],
    ['p-19', 'Lotus Biscoff Pancake', 6],
    // Brownies
    ['p-27', 'Triple Chocolate Brownie', 1],
    ['p-26', 'Nuts Brownie', 2],
    ['p-28', 'KitKat Brownie', 3],
    ['p-29', 'OreO Brownie', 4],
    ['p-30', 'Biscoff d.Choco Brownie', 5],
    ['p-31', 'Kinder Joy Bowl', 6],
    ['p-32', 'ChocoTub Treat', 7],
    ['p-75', 'Regular Tub (Brownie Tub)', 8],
    ['p-76', 'Loaded Tub (Brownie Tub)', 9],
    // Bomboloni
    ['p-33', 'Choco Bomboloni', 1],
    ['p-34', 'Nutella Bomboloni', 2],
    ['p-35', 'Biscoff Bomboloni', 3],
    // Cakes
    ['p-47', 'Cloud Cake', 1],
    ['p-37', 'Matilda Cake', 2],
    // Cheese Cake
    ['p-38', 'Burnt Basque Cheesecake', 1],
    ['p-48', 'Lotus Biscoff Cheesecake', 2],
    ['p-49', 'Chocolate Cheesecake', 3],
    ['p-50', 'Nutella Cheesecake', 4],
    ['p-51', 'Blueberry Cheesecake', 5],
    // Tiramisu
    ['p-39', 'OG Tiramisu', 1],
    ['p-46', 'Blueberry Tiramisu', 2],
    // Buns
    ['p-40', 'Korean Cheese Bun', 1],
    // Tresleches
    ['p-42', 'Classic Tres Leches', 1],
    ['p-43', 'Rose Tres Leches', 2],
    ['p-41', 'Pistachio Tres Leches', 3],
    // Croissant
    ['p-44', 'Pistachio Croissant', 1],
    ['p-45', 'Triple Chocolate Croissant', 2],
    // Fried Chicken
    ['p-53', 'Boneless Fried Chicken (100g)', 1],
    ['p-54', 'Boneless Fried Chicken (250g)', 2],
    // Chicken Burger
    ['p-55', 'Classic Crispy Chicken Burger', 1],
    ['p-56', 'Double Chicken Burger (No Bun)', 2],
    // Chicken Loaded Fries
    ['p-57', 'Chicken Loaded Fries', 1],
    // Sides
    ['p-58', 'French Fries', 1],
    ['p-59', 'Peri Peri Fries', 2],
    // Thickshakes
    ['p-60', 'Lotus Biscoff Thickshake (480ml)', 1],
    ['p-61', 'Cold Milo Thickshake (480ml)', 2],
    ['p-62', 'Chocolate Thickshake (480ml)', 3],
    // Mojitos
    ['p-63', 'Classic Mint Mojito', 1],
    ['p-64', 'Blue Lagoon Mojito', 2],
    ['p-65', 'Strawberry Mojito', 3],
    // Combo Offers
    ['p-66', '1. Snack Combo', 1],
    ['p-67', '2. Fries Combo', 2],
    ['p-68', '3. Best Seller Combo', 3],
    ['p-69', '4. Burger Feast', 4],
    ['p-70', '5. Share Combo', 5],
    ['p-71', '6. Choco Special Combo', 6],
    ['p-72', 'Launch Offer: French Fries (with Burger)', 7],
    // London Strawberry
    ['p-77', 'London Strawberry (Regular)', 1],
    ['p-78', 'London Strawberry (Loaded)', 2],
  ]
  await Promise.all(
    exactItemOrder.map(([id, name, sortOrder]) =>
      Product.updateMany(
        {
          $or: [
            { id },
            { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
          ],
        },
        { $set: { sort_order: sortOrder, updated_at: now } }
      )
    )
  )

  // Ensure all 10 Waffles & 6 Mini Pancakes from official menu are present and active
  const catWaffles = await findOrCreateCat({ id: 'cat-2', slug: 'waffles', name: 'Waffles', color: '#F0C14B', sort_order: 2 })
  const waffleSync = [
    { id: 'p-8', category_id: catWaffles, name: 'Triple Chocolate Waffle', price: 119, royalty_points: 10, badge: 'Bestseller', image: '/images/products/Triple_Chocolate_Waffle.jpg', description: 'Triple the chocolate, triple the joy.' },
    { id: 'p-9', category_id: catWaffles, name: 'Lotus Biscoff Waffle', price: 159, royalty_points: 12, badge: 'Chef Pick', image: '/images/products/Lotus_Biscoff_Waffle.jpg', description: 'Crunch in every bite with Lotus Biscoff spread.' },
    { id: 'p-14', category_id: catWaffles, name: 'Death By Chocolate Waffle', price: 119, royalty_points: 10, badge: 'Intense', image: '/images/products/Dead_By_Chocolate.jpg', description: 'For those who dare to indulge in intense dark chocolate.' },
  ]
  for (const w of waffleSync) {
    const existingW = await Product.findOne({ id: w.id }).lean()
    if (!existingW) {
      await Product.create({
        ...w,
        slug: w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        is_available: 1,
        is_featured: 1,
        is_bestseller: 1,
        created_at: now,
        updated_at: now,
      })
    } else {
      await Product.updateOne(
        { _id: existingW._id },
        { $set: { category_id: w.category_id, name: w.name, price: w.price, is_available: 1, updated_at: now } }
      )
    }
  }

  const newSavoryMenuItems = [
    { id: 'p-53', category_id: catFriedChicken, name: 'Boneless Fried Chicken (100g)', price: 89, royalty_points: 5, badge: 'Crispy', image: '/images/products/hero_chocolate.jpg', description: 'Golden crispy boneless fried chicken strips (100g) seasoned with signature spices.', ingredients: 'Tender Chicken Breast, Crispy Spiced Batter, Signature Seasoning', dietary_info: 'Freshly Prepared, Halal', portion_size: '100g', is_featured: 0, is_bestseller: 1 },
    { id: 'p-54', category_id: catFriedChicken, name: 'Boneless Fried Chicken (250g)', price: 219, royalty_points: 15, badge: 'Share Pack', image: '/images/products/hero_chocolate.jpg', description: 'Generous 250g portion of crispy boneless fried chicken.', ingredients: 'Tender Chicken Breast, Crispy Spiced Batter, Signature Seasoning', dietary_info: 'Freshly Prepared, Halal', portion_size: '250g', is_featured: 1, is_bestseller: 0 },
    { id: 'p-55', category_id: catChickenBurger, name: 'Classic Crispy Chicken Burger', price: 129, royalty_points: 10, badge: 'Popular', image: '/images/products/hero_chocolate.jpg', description: 'Crispy fried chicken fillet with fresh lettuce and signature burger sauce in a toasted bun.', ingredients: 'Brioche Bun, Crispy Chicken Fillet, Lettuce, Signature Sauce', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Burger', is_featured: 1, is_bestseller: 1 },
    { id: 'p-56', category_id: catChickenBurger, name: 'Double Chicken Burger (No Bun)', price: 199, royalty_points: 15, badge: 'Protein Special', image: '/images/products/hero_chocolate.jpg', description: 'Double crispy fried chicken fillets layered with cheese and signature sauce (No Bun).', ingredients: 'Double Crispy Chicken Fillets, Cheese Slice, Signature Sauce', dietary_info: 'Freshly Prepared, Halal', portion_size: 'Double Fillet', is_featured: 0, is_bestseller: 0 },
    { id: 'p-57', category_id: catLoadedFries, name: 'Chicken Loaded Fries', price: 159, royalty_points: 10, badge: 'Bestseller', image: '/images/products/hero_chocolate.jpg', description: 'Crispy chicken loaded fries with cheese sauce. Optional Add-ons: Single Cheese (+₹10) or Double Cheese (+₹20).', ingredients: 'Crispy Fries, Popcorn Chicken, Creamy Cheese Sauce, Spices', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Bowl', is_featured: 1, is_bestseller: 1 },
    { id: 'p-58', category_id: catSides, name: 'French Fries', price: 69, royalty_points: 5, badge: 'Classic', image: '/images/products/hero_chocolate.jpg', description: 'Crispy golden salted French fries.', ingredients: 'Potatoes, Sea Salt', dietary_info: '100% Vegetarian', portion_size: 'Regular', is_featured: 0, is_bestseller: 0 },
    { id: 'p-59', category_id: catSides, name: 'Peri Peri Fries', price: 79, royalty_points: 5, badge: 'Spicy', image: '/images/products/hero_chocolate.jpg', description: 'Crispy French fries tossed in tangy spicy peri peri seasoning.', ingredients: 'Potatoes, Peri Peri Spice Mix', dietary_info: '100% Vegetarian', portion_size: 'Regular', is_featured: 0, is_bestseller: 1 },
    { id: 'p-60', category_id: catThickshakes, name: 'Lotus Biscoff Thickshake (480ml)', price: 180, royalty_points: 15, badge: 'Signature', image: '/images/products/hero_chocolate.jpg', description: 'Rich creamy thickshake blended with Lotus Biscoff spread and biscuit crumbs (480ml).', ingredients: 'Lotus Biscoff Spread, Ice Cream, Milk, Biscoff Crumbs', dietary_info: '100% Vegetarian, Eggless', portion_size: '480ml', is_featured: 1, is_bestseller: 1 },
    { id: 'p-61', category_id: catThickshakes, name: 'Cold Milo Thickshake (480ml)', price: 180, royalty_points: 15, badge: 'Popular', image: '/images/products/hero_chocolate.jpg', description: 'Chilled chocolate malt Milo thickshake topped with Milo crunch (480ml).', ingredients: 'Nestle Milo, Ice Cream, Chilled Milk, Cocoa', dietary_info: '100% Vegetarian, Eggless', portion_size: '480ml', is_featured: 0, is_bestseller: 0 },
    { id: 'p-62', category_id: catThickshakes, name: 'Chocolate Thickshake (480ml)', price: 180, royalty_points: 15, badge: 'Classic', image: '/images/products/hero_chocolate.jpg', description: 'Indulgent Belgian chocolate thickshake (480ml).', ingredients: 'Belgian Chocolate, Ice Cream, Chilled Milk, Chocolate Drizzle', dietary_info: '100% Vegetarian, Eggless', portion_size: '480ml', is_featured: 0, is_bestseller: 0 },
    { id: 'p-63', category_id: catMojitos, name: 'Classic Mint Mojito', price: 70, royalty_points: 5, badge: 'Refreshing', image: '/images/products/hero_chocolate.jpg', description: 'Refreshing lime and fresh mint cooler.', ingredients: 'Fresh Mint, Lime, Sparkling Soda, Ice', dietary_info: '100% Vegetarian', portion_size: '1 Glass', is_featured: 0, is_bestseller: 1 },
    { id: 'p-64', category_id: catMojitos, name: 'Blue Lagoon Mojito', price: 70, royalty_points: 5, badge: 'Cooler', image: '/images/products/hero_chocolate.jpg', description: 'Vibrant citrus blue curacao virgin mojito.', ingredients: 'Blue Curacao Syrup, Lime, Mint, Sparkling Soda', dietary_info: '100% Vegetarian', portion_size: '1 Glass', is_featured: 0, is_bestseller: 0 },
    { id: 'p-65', category_id: catMojitos, name: 'Strawberry Mojito', price: 70, royalty_points: 5, badge: 'Fruity', image: '/images/products/hero_chocolate.jpg', description: 'Sweet strawberry crush blended with fresh mint and lime soda.', ingredients: 'Strawberry Crush, Fresh Mint, Lime, Sparkling Soda', dietary_info: '100% Vegetarian', portion_size: '1 Glass', is_featured: 0, is_bestseller: 0 },
    { id: 'p-66', category_id: catCombos, name: '1. Snack Combo', price: 179, royalty_points: 15, badge: 'Save ₹20', image: '/images/products/hero_chocolate.jpg', description: 'Classic Crispy Chicken Burger + Any Mojito (Save ₹20).', ingredients: 'Classic Crispy Chicken Burger, Choice of Mojito', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Combo', is_featured: 1, is_bestseller: 0 },
    { id: 'p-67', category_id: catCombos, name: '2. Fries Combo', price: 199, royalty_points: 15, badge: 'Save ₹29', image: '/images/products/hero_chocolate.jpg', description: 'Boneless Fried Chicken (100g) + French Fries + Any Mojito (Save ₹29).', ingredients: 'Boneless Fried Chicken 100g, French Fries, Choice of Mojito', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Combo', is_featured: 0, is_bestseller: 0 },
    { id: 'p-68', category_id: catCombos, name: '3. Best Seller Combo', price: 299, royalty_points: 25, badge: 'Save ₹39', image: '/images/products/hero_chocolate.jpg', description: 'Boneless Fried Chicken (100g) + Peri Peri Fries + Any Thickshake (Save ₹39).', ingredients: 'Boneless Fried Chicken 100g, Peri Peri Fries, Choice of Thickshake', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Combo', is_featured: 1, is_bestseller: 1 },
    { id: 'p-69', category_id: catCombos, name: '4. Burger Feast', price: 299, royalty_points: 25, badge: 'Save ₹39', image: '/images/products/hero_chocolate.jpg', description: 'Double Chicken Burger + French Fries + Any Mojito (Save ₹39).', ingredients: 'Double Chicken Burger, French Fries, Choice of Mojito', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Combo', is_featured: 0, is_bestseller: 0 },
    { id: 'p-70', category_id: catCombos, name: '5. Share Combo', price: 379, royalty_points: 30, badge: 'Save ₹59', image: '/images/products/hero_chocolate.jpg', description: '2x Boneless Fried Chicken (100g each) + 2x French Fries + 2x Mojitos (Save ₹59).', ingredients: '2x Boneless Fried Chicken 100g, 2x French Fries, 2x Mojitos', dietary_info: 'Freshly Prepared, Halal', portion_size: 'Serves 2', is_featured: 1, is_bestseller: 0 },
    { id: 'p-71', category_id: catCombos, name: '6. Choco Special Combo', price: 319, royalty_points: 25, badge: 'Save ₹20', image: '/images/products/hero_chocolate.jpg', description: 'Chicken Loaded Fries + Any Thickshake (Save ₹20).', ingredients: 'Chicken Loaded Fries, Choice of Thickshake', dietary_info: 'Freshly Prepared, Halal', portion_size: '1 Combo', is_featured: 1, is_bestseller: 1 },
    { id: 'p-72', category_id: catCombos, name: 'Launch Offer: French Fries (with Burger)', price: 39, royalty_points: 0, badge: 'Launch Offer', image: '/images/products/hero_chocolate.jpg', description: 'Buy any Burger and get French Fries at just ₹39.', ingredients: 'French Fries (Launch Offer Add-on with Burger)', dietary_info: '100% Vegetarian', portion_size: 'Regular', is_featured: 0, is_bestseller: 0 },
  ]

  for (const item of newSavoryMenuItems) {
    const existing = await Product.findOne({
      name: { $regex: `^${item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    }).lean()
    if (!existing) {
      let newProdId = item.id
      let pSeq = 73
      while (await Product.exists({ id: newProdId })) {
        newProdId = `p-${pSeq++}`
      }
      await Product.create({
        ...item,
        id: newProdId,
        slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        is_available: 1,
        created_at: now,
        updated_at: now,
      })
    } else {
      await Product.updateOne(
        { _id: existing._id },
        { $set: { category_id: item.category_id, price: item.price, is_available: 1, updated_at: now } }
      )
    }
  }

  const officialRewards = [
    {
      id: 'rew-1',
      name: '₹50 OFF (100 Points)',
      description: 'Redeem 100 Points for ₹50 OFF on a minimum ₹500 bill (Pay ₹450). Max 10% discount.',
      points_required: 100,
      discount_type: 'FIXED',
      discount_value: 50,
      min_order_value: 500,
      is_active: 1,
      validity_days: 90,
      created_at: now,
    },
    {
      id: 'rew-2',
      name: '₹100 OFF (200 Points)',
      description: 'Redeem 200 Points for ₹100 OFF on a minimum ₹1,000 bill (Pay ₹900). Max 10% discount.',
      points_required: 200,
      discount_type: 'FIXED',
      discount_value: 100,
      min_order_value: 1000,
      is_active: 1,
      validity_days: 90,
      created_at: now,
    },
    {
      id: 'rew-3',
      name: '₹150 OFF (300 Points)',
      description: 'Redeem 300 Points for ₹150 OFF on a minimum ₹1,500 bill (Pay ₹1,350). Max 10% discount.',
      points_required: 300,
      discount_type: 'FIXED',
      discount_value: 150,
      min_order_value: 1500,
      is_active: 1,
      validity_days: 90,
      created_at: now,
    },
  ]
  for (const rw of officialRewards) {
    const existingRw = await Reward.findOne({ id: rw.id }).lean()
    if (!existingRw) {
      await Reward.create(rw)
    } else {
      await Reward.updateOne(
        { id: rw.id },
        {
          $set: {
            name: rw.name,
            description: rw.description,
            points_required: rw.points_required,
            discount_value: rw.discount_value,
            min_order_value: rw.min_order_value,
            validity_days: rw.validity_days,
            is_active: 1,
          },
        }
      )
    }
  }
}
