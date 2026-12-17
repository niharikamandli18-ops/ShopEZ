require('dotenv').config();
const User = require('../models/User');
const Seller = require('../models/Seller');
const DeliveryPartner = require('../models/DeliveryPartner');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');
const Address = require('../models/Address');
const InventoryLog = require('../models/InventoryLog');
const { connectDB, disconnectDB } = require('../config/db');
const { ensureAdminExists } = require('./seedAdmin');
const { slugify, uniqueSlug } = require('./slugify');

const seedDemoDataIfEmpty = async () => {
  const existingProducts = await Product.countDocuments();
  if (existingProducts > 0) return;

  await ensureAdminExists();

  // Categories
  const categoryData = [
    { name: 'Electronics', icon: 'bi-laptop', description: 'Smartphones, laptops, audio & gadgets', displayOrder: 1 },
    { name: 'Fashion', icon: 'bi-bag', description: 'Apparel, footwear & lifestyle accessories', displayOrder: 2 },
    { name: 'Home & Living', icon: 'bi-house-heart', description: 'Furniture, lighting & decor', displayOrder: 3 },
    { name: 'Sports & Fitness', icon: 'bi-trophy', description: 'Activewear, gym gear & outdoor', displayOrder: 4 },
    { name: 'Beauty & Personal Care', icon: 'bi-stars', description: 'Skincare, grooming & wellness', displayOrder: 5 },
    { name: 'Books & Stationery', icon: 'bi-book', description: 'Bestsellers, study & office supplies', displayOrder: 6 }
  ];

  const categories = {};
  for (const c of categoryData) {
    const doc = await Category.findOneAndUpdate(
      { slug: slugify(c.name) },
      { ...c, slug: slugify(c.name), isActive: true },
      { upsert: true, new: true }
    );
    categories[c.name] = doc;
  }

  // Brands
  const brandNames = ['AeroTech', 'UrbanLoom', 'NordicHome', 'PulseFit', 'VelvetGlow', 'ApexGear'];
  const brands = {};
  for (const bName of brandNames) {
    const doc = await Brand.findOneAndUpdate(
      { slug: slugify(bName) },
      { name: bName, slug: slugify(bName), isActive: true },
      { upsert: true, new: true }
    );
    brands[bName] = doc;
  }

  // Demo users
  const ensureUser = async (data) => {
    let user = await User.findOne({ email: data.email });
    if (!user) user = await User.create(data);
    return user;
  };

  const sellerUser = await ensureUser({
    name: 'Arjun Mehta',
    email: 'seller@shopez.com',
    phone: '9876543210',
    password: 'Password@123',
    role: 'seller'
  });

  let seller = await Seller.findOne({ user: sellerUser._id });
  if (!seller) {
    seller = await Seller.create({
      user: sellerUser._id,
      businessName: 'ShopEZ Official Tech & Lifestyle',
      businessEmail: 'seller@shopez.com',
      businessPhone: '9876543210',
      gstNumber: '29ABCDE1234F1Z5',
      businessDescription: 'Authorized multi-category retail partner on ShopEZ.',
      businessAddress: {
        street: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India'
      },
      bankDetails: {
        accountHolderName: 'Arjun Mehta',
        bankName: 'HDFC Bank',
        accountNumberLast4: '4821',
        ifscCode: 'HDFC0000123',
        upiId: 'arjun@hdfcbank'
      },
      verificationStatus: 'approved'
    });
  }

  const customerUser = await ensureUser({
    name: 'Priya Sharma',
    email: 'customer@shopez.com',
    phone: '9876501234',
    password: 'Password@123',
    role: 'customer'
  });

  const existingAddr = await Address.countDocuments({ user: customerUser._id });
  if (!existingAddr) {
    await Address.create({
      user: customerUser._id,
      fullName: 'Priya Sharma',
      phone: '9876501234',
      street: '18 Indiranagar 100ft Road',
      landmark: 'Near Metro Station',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560038',
      label: 'Home',
      isDefault: true
    });
  }

  const deliveryUser = await ensureUser({
    name: 'Ravi Kumar',
    email: 'delivery@shopez.com',
    phone: '9876598765',
    password: 'Password@123',
    role: 'delivery'
  });

  const existingPartner = await DeliveryPartner.findOne({ user: deliveryUser._id });
  if (!existingPartner) {
    await DeliveryPartner.create({
      user: deliveryUser._id,
      vehicleType: 'scooter',
      vehicleNumber: 'KA01AB4567',
      licenseNumber: 'KA012022009911',
      serviceAreas: ['Bengaluru', '560001', '560038'],
      isAvailable: true,
      isVerified: true
    });
  }

  // Products
  const demoProducts = [
    {
      name: 'AeroTech Noise-Cancelling Wireless Headphones',
      shortDescription: '40-hour battery, ANC, Bluetooth 5.3 studio sound',
      description:
        'Experience crystal-clear audio with active noise cancellation, plush memory-foam ear cushions, and rapid USB-C charging.',
      category: categories['Electronics']._id,
      brand: brands['AeroTech']._id,
      price: 5999,
      discountPrice: 4499,
      stock: 35,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'AERO-HP-001',
      images: [
        { url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'AERO-HP-BLK', size: 'Standard', color: 'Midnight Navy', price: 4499, stock: 20 },
        { sku: 'AERO-HP-SLV', size: 'Standard', color: 'Silver Mist', price: 4699, stock: 15 }
      ],
      tags: ['headphones', 'wireless', 'anc', 'audio'],
      isFeatured: true,
      isTrending: true,
      soldCount: 124,
      ratingAverage: 4.7,
      ratingCount: 38
    },
    {
      name: 'ApexGear Smart Fitness Watch Pro',
      shortDescription: 'AMOLED display, SpO2, GPS tracking & 10-day battery',
      description:
        'Track workouts, heart rate, sleep quality, and notifications effortlessly with 5ATM water resistance.',
      category: categories['Electronics']._id,
      brand: brands['ApexGear']._id,
      price: 4999,
      discountPrice: 3499,
      stock: 42,
      minStockLevel: 8,
      reorderPoint: 12,
      sku: 'APEX-SW-002',
      images: [
        { url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'APEX-SW-BLK', size: '44mm', color: 'Obsidian', price: 3499, stock: 25 },
        { sku: 'APEX-SW-PRP', size: '40mm', color: 'Royal Purple', price: 3499, stock: 17 }
      ],
      tags: ['smartwatch', 'fitness', 'wearable'],
      isFeatured: true,
      isTrending: true,
      soldCount: 95,
      ratingAverage: 4.5,
      ratingCount: 24
    },
    {
      name: 'UrbanLoom Classic Tailored Cotton Blazer',
      shortDescription: 'Breathable structured weave for smart-casual occasions',
      description:
        'Crafted from premium combed cotton with a modern slim silhouette, inner utility pockets, and wrinkle-resistant finish.',
      category: categories['Fashion']._id,
      brand: brands['UrbanLoom']._id,
      price: 3999,
      discountPrice: 2899,
      stock: 28,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'UL-BLZ-003',
      images: [
        { url: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'UL-BLZ-M', size: 'M', color: 'Navy Blue', price: 2899, stock: 12 },
        { sku: 'UL-BLZ-L', size: 'L', color: 'Navy Blue', price: 2899, stock: 16 }
      ],
      tags: ['blazer', 'fashion', 'menswear'],
      isFeatured: true,
      isTrending: false,
      soldCount: 61,
      ratingAverage: 4.4,
      ratingCount: 15
    },
    {
      name: 'PulseFit Carbon Running Sneakers',
      shortDescription: 'Lightweight responsive foam midsole for daily runs',
      description:
        'Engineered knit upper with high-traction rubber outsole built for comfort across city pavements and treadmills.',
      category: categories['Sports & Fitness']._id,
      brand: brands['PulseFit']._id,
      price: 3499,
      discountPrice: 2499,
      stock: 18,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'PF-SNK-004',
      images: [
        { url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'PF-SNK-8', size: 'UK 8', color: 'Crimson / White', price: 2499, stock: 9 },
        { sku: 'PF-SNK-9', size: 'UK 9', color: 'Crimson / White', price: 2499, stock: 9 }
      ],
      tags: ['shoes', 'running', 'sneakers', 'fitness'],
      isFeatured: false,
      isTrending: true,
      soldCount: 112,
      ratingAverage: 4.8,
      ratingCount: 41
    },
    {
      name: 'NordicHome Minimalist Desk Lamp',
      shortDescription: 'Dimmable warm-to-cool LED with wireless charging base',
      description:
        'Sleek anodized aluminum body with touch brightness controls and built-in Qi wireless phone charging pad.',
      category: categories['Home & Living']._id,
      brand: brands['NordicHome']._id,
      price: 2299,
      discountPrice: 1799,
      stock: 4,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'NH-LMP-005',
      images: [
        { url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['lamp', 'home', 'desk', 'lighting'],
      isFeatured: true,
      isTrending: false,
      soldCount: 48,
      ratingAverage: 4.6,
      ratingCount: 19
    },
    {
      name: 'VelvetGlow Vitamin C Radiance Serum',
      shortDescription: '20% stabilized Vitamin C + Hyaluronic Acid 30ml',
      description:
        'Dermatologically tested daily brightening serum that hydrates, evens skin tone, and boosts natural glow.',
      category: categories['Beauty & Personal Care']._id,
      brand: brands['VelvetGlow']._id,
      price: 999,
      discountPrice: 749,
      stock: 55,
      minStockLevel: 10,
      reorderPoint: 15,
      sku: 'VG-SRM-006',
      images: [
        { url: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['skincare', 'serum', 'beauty'],
      isFeatured: false,
      isTrending: true,
      soldCount: 150,
      ratingAverage: 4.7,
      ratingCount: 52
    },
    {
      name: 'AeroTech UltraBook Pro 14 Laptop',
      shortDescription: '14-inch 2.8K display, 16GB RAM, 512GB NVMe SSD',
      description:
        'Featherweight aluminum chassis powered by next-gen octa-core performance, all-day 14-hour battery, and Thunderbolt 4 connectivity.',
      category: categories['Electronics']._id,
      brand: brands['AeroTech']._id,
      price: 68999,
      discountPrice: 59999,
      stock: 14,
      minStockLevel: 3,
      reorderPoint: 6,
      sku: 'AERO-LP-007',
      images: [
        { url: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80' },
        { url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80' }
      ],
      specifications: [
        { key: 'Processor', value: 'Octa-Core 14th Gen' },
        { key: 'Memory', value: '16GB LPDDR5' },
        { key: 'Storage', value: '512GB PCIe 4.0 SSD' }
      ],
      tags: ['laptop', 'ultrabook', 'work', 'electronics'],
      isFeatured: true,
      isTrending: true,
      soldCount: 44,
      ratingAverage: 4.9,
      ratingCount: 19
    },
    {
      name: 'ApexGear Mechanical RGB Gaming Keyboard',
      shortDescription: 'Hot-swappable tactile switches, aluminum top plate',
      description:
        'Compact 75% wireless mechanical keyboard with per-key RGB backlighting, PBT keycaps, and multi-device Bluetooth pairing.',
      category: categories['Electronics']._id,
      brand: brands['ApexGear']._id,
      price: 4499,
      discountPrice: 3299,
      stock: 26,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'APEX-KB-008',
      images: [
        { url: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['keyboard', 'gaming', 'mechanical', 'desk'],
      isFeatured: false,
      isTrending: true,
      soldCount: 83,
      ratingAverage: 4.6,
      ratingCount: 27
    },
    {
      name: 'UrbanLoom Merino Wool Crewneck Sweater',
      shortDescription: 'Soft mid-weight knit for layered everyday comfort',
      description:
        'Fine-gauge ethical merino wool pullover offering natural warmth, breathability, and effortless smart-casual styling.',
      category: categories['Fashion']._id,
      brand: brands['UrbanLoom']._id,
      price: 2999,
      discountPrice: 2199,
      stock: 22,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'UL-SWT-009',
      images: [
        { url: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'UL-SWT-S', size: 'S', color: 'Charcoal', price: 2199, stock: 7 },
        { sku: 'UL-SWT-M', size: 'M', color: 'Charcoal', price: 2199, stock: 8 },
        { sku: 'UL-SWT-L', size: 'L', color: 'Navy', price: 2199, stock: 7 }
      ],
      tags: ['sweater', 'knitwear', 'fashion'],
      isFeatured: false,
      isTrending: false,
      soldCount: 54,
      ratingAverage: 4.5,
      ratingCount: 16
    },
    {
      name: 'UrbanLoom Polarized Classic Sunglasses',
      shortDescription: 'UV400 protection with lightweight acetate frames',
      description:
        'Hand-finished polarized lenses reduce glare during drives and outdoor travel while providing crisp visual clarity.',
      category: categories['Fashion']._id,
      brand: brands['UrbanLoom']._id,
      price: 1799,
      discountPrice: 1299,
      stock: 40,
      minStockLevel: 6,
      reorderPoint: 12,
      sku: 'UL-SUN-010',
      images: [
        { url: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['sunglasses', 'accessories', 'fashion'],
      isFeatured: false,
      isTrending: true,
      soldCount: 109,
      ratingAverage: 4.6,
      ratingCount: 33
    },
    {
      name: 'NordicHome Pour-Over Ceramic Coffee Set',
      shortDescription: 'Matte stoneware carafe & dripper for artisan brewing',
      description:
        'Brew balanced cafe-style pour-over coffee at home with heat-retaining glazed ceramic and precision spiral ridges.',
      category: categories['Home & Living']._id,
      brand: brands['NordicHome']._id,
      price: 1999,
      discountPrice: 1499,
      stock: 30,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'NH-COF-011',
      images: [
        { url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['coffee', 'ceramic', 'kitchen', 'home'],
      isFeatured: true,
      isTrending: false,
      soldCount: 72,
      ratingAverage: 4.8,
      ratingCount: 22
    },
    {
      name: 'NordicHome Ergonomic Mesh Office Chair',
      shortDescription: 'Lumbar support, breathable mesh & 3D adjustable armrests',
      description:
        'Designed for long workdays with dynamic lumbar support, tilt tension lock, and silent rolling casters.',
      category: categories['Home & Living']._id,
      brand: brands['NordicHome']._id,
      price: 11999,
      discountPrice: 8999,
      stock: 11,
      minStockLevel: 3,
      reorderPoint: 5,
      sku: 'NH-CHR-012',
      images: [
        { url: 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['chair', 'office', 'furniture', 'ergonomic'],
      isFeatured: false,
      isTrending: true,
      soldCount: 39,
      ratingAverage: 4.7,
      ratingCount: 14
    },
    {
      name: 'PulseFit Pro Grip Cork & TPE Yoga Mat',
      shortDescription: '6mm extra cushioning, non-slip alignment lines & carry strap',
      description:
        'Eco-conscious dual-layer exercise mat engineered for superior wet and dry grip during yoga, pilates, and HIIT.',
      category: categories['Sports & Fitness']._id,
      brand: brands['PulseFit']._id,
      price: 1899,
      discountPrice: 1349,
      stock: 34,
      minStockLevel: 6,
      reorderPoint: 12,
      sku: 'PF-YOG-013',
      images: [
        { url: 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['yoga', 'mat', 'fitness', 'workout'],
      isFeatured: false,
      isTrending: false,
      soldCount: 88,
      ratingAverage: 4.6,
      ratingCount: 29
    },
    {
      name: 'PulseFit Insulated Stainless Steel Bottle (1L)',
      shortDescription: 'Keeps drinks ice-cold for 24h or hot for 12h',
      description:
        'BPA-free 18/8 food-grade stainless steel vacuum bottle with leak-proof sport chug cap.',
      category: categories['Sports & Fitness']._id,
      brand: brands['PulseFit']._id,
      price: 1199,
      discountPrice: 899,
      stock: 60,
      minStockLevel: 10,
      reorderPoint: 20,
      sku: 'PF-BTL-014',
      images: [
        { url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['bottle', 'hydration', 'sports', 'gym'],
      isFeatured: false,
      isTrending: false,
      soldCount: 140,
      ratingAverage: 4.8,
      ratingCount: 47
    },
    {
      name: 'VelvetGlow Botanical Hydra-Repair Moisturizer',
      shortDescription: 'Ceramide + Squalane barrier cream for all skin types',
      description:
        'Non-comedogenic rich yet weightless daily moisturizer that locks in 48-hour hydration and calms redness.',
      category: categories['Beauty & Personal Care']._id,
      brand: brands['VelvetGlow']._id,
      price: 1299,
      discountPrice: 949,
      stock: 45,
      minStockLevel: 8,
      reorderPoint: 15,
      sku: 'VG-MST-015',
      images: [
        { url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['moisturizer', 'skincare', 'beauty'],
      isFeatured: false,
      isTrending: false,
      soldCount: 77,
      ratingAverage: 4.6,
      ratingCount: 21
    },
    {
      name: 'ApexGear Hardcover Dotted Productivity Notebook & Pen Set',
      shortDescription: '120gsm fountain-pen friendly ivory paper, 200 numbered pages',
      description:
        'Lay-flat thread-bound A5 planner notebook paired with a precision matte-black rollerball pen for deep focus.',
      category: categories['Books & Stationery']._id,
      brand: brands['ApexGear']._id,
      price: 899,
      discountPrice: 649,
      stock: 50,
      minStockLevel: 10,
      reorderPoint: 15,
      sku: 'APEX-NB-016',
      images: [
        { url: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['notebook', 'stationery', 'books', 'journal'],
      isFeatured: true,
      isTrending: false,
      soldCount: 118,
      ratingAverage: 4.9,
      ratingCount: 36
    },
    {
      name: 'AeroTech 4K Portable Bluetooth Speaker',
      shortDescription: '360° spatial sound, IPX7 waterproof, 20-hour playtime',
      description:
        'Rugged fabric-wrapped portable speaker delivering deep bass and crisp highs indoors or poolside with USB-C fast charging.',
      category: categories['Electronics']._id,
      brand: brands['AeroTech']._id,
      price: 4299,
      discountPrice: 3199,
      stock: 32,
      minStockLevel: 6,
      reorderPoint: 12,
      sku: 'AERO-SPK-017',
      images: [
        { url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['speaker', 'bluetooth', 'audio', 'portable'],
      isFeatured: false,
      isTrending: true,
      soldCount: 91,
      ratingAverage: 4.7,
      ratingCount: 31
    },
    {
      name: 'ApexGear GaN 65W Multi-Port Fast Charger & Cable',
      shortDescription: 'Dual USB-C PD + USB-A port for laptops, tablets & phones',
      description:
        'Compact Gallium Nitride power adapter capable of fast-charging a laptop and smartphone simultaneously with surge protection.',
      category: categories['Electronics']._id,
      brand: brands['ApexGear']._id,
      price: 2499,
      discountPrice: 1799,
      stock: 48,
      minStockLevel: 8,
      reorderPoint: 15,
      sku: 'APEX-CHG-018',
      images: [
        { url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['charger', 'usb-c', 'gan', 'accessories'],
      isFeatured: false,
      isTrending: false,
      soldCount: 134,
      ratingAverage: 4.8,
      ratingCount: 44
    },
    {
      name: 'UrbanLoom Minimalist Leather Crossbody Tote',
      shortDescription: 'Full-grain vegan leather with padded 13-inch sleeve',
      description:
        'Structured everyday commuter tote featuring detachable shoulder strap, brass hardware, and zippered security compartment.',
      category: categories['Fashion']._id,
      brand: brands['UrbanLoom']._id,
      price: 3599,
      discountPrice: 2699,
      stock: 19,
      minStockLevel: 4,
      reorderPoint: 8,
      sku: 'UL-TOT-019',
      images: [
        { url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'UL-TOT-TAN', size: 'Medium', color: 'Saddle Tan', price: 2699, stock: 10 },
        { sku: 'UL-TOT-BLK', size: 'Medium', color: 'Espresso Black', price: 2699, stock: 9 }
      ],
      tags: ['bag', 'tote', 'fashion', 'accessories'],
      isFeatured: true,
      isTrending: false,
      soldCount: 68,
      ratingAverage: 4.6,
      ratingCount: 23
    },
    {
      name: 'UrbanLoom Everyday Relaxed Denim Jacket',
      shortDescription: '12oz organic washed cotton denim with utility pockets',
      description:
        'Timeless medium-wash denim jacket tailored for layering across seasons with reinforced seams and matte metal buttons.',
      category: categories['Fashion']._id,
      brand: brands['UrbanLoom']._id,
      price: 3799,
      discountPrice: 2799,
      stock: 25,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'UL-DNM-020',
      images: [
        { url: 'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?auto=format&fit=crop&w=800&q=80' }
      ],
      variants: [
        { sku: 'UL-DNM-M', size: 'M', color: 'Indigo Wash', price: 2799, stock: 13 },
        { sku: 'UL-DNM-L', size: 'L', color: 'Indigo Wash', price: 2799, stock: 12 }
      ],
      tags: ['jacket', 'denim', 'outerwear', 'fashion'],
      isFeatured: false,
      isTrending: true,
      soldCount: 79,
      ratingAverage: 4.7,
      ratingCount: 25
    },
    {
      name: 'NordicHome Woven Throw Blanket & Cushion Set',
      shortDescription: '100% organic cotton waffle throw + 2 linen cushion covers',
      description:
        'Soft, breathable living-room accent bundle in calming neutral tones designed to elevate sofas and reading corners.',
      category: categories['Home & Living']._id,
      brand: brands['NordicHome']._id,
      price: 2499,
      discountPrice: 1849,
      stock: 27,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'NH-THW-021',
      images: [
        { url: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['blanket', 'cushions', 'decor', 'home'],
      isFeatured: false,
      isTrending: false,
      soldCount: 57,
      ratingAverage: 4.5,
      ratingCount: 18
    },
    {
      name: 'NordicHome Ultrasonic Essential Oil Aroma Diffuser',
      shortDescription: '300ml wood-grain mist diffuser with 7-color ambient glow',
      description:
        'Whisper-quiet ultrasonic humidifier and aromatherapy diffuser with auto shut-off timer for bedrooms and workspaces.',
      category: categories['Home & Living']._id,
      brand: brands['NordicHome']._id,
      price: 1699,
      discountPrice: 1199,
      stock: 38,
      minStockLevel: 6,
      reorderPoint: 12,
      sku: 'NH-DIF-022',
      images: [
        { url: 'https://images.unsplash.com/photo-1602928321679-560bb453f190?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['diffuser', 'aroma', 'home', 'wellness'],
      isFeatured: false,
      isTrending: true,
      soldCount: 102,
      ratingAverage: 4.7,
      ratingCount: 34
    },
    {
      name: 'PulseFit Adjustable Dumbbell Pair (2kg–10kg)',
      shortDescription: 'Quick-dial weight selector with anti-roll neoprene grip',
      description:
        'Space-saving home strength training set allowing smooth weight transitions between sets without cluttered plates.',
      category: categories['Sports & Fitness']._id,
      brand: brands['PulseFit']._id,
      price: 5499,
      discountPrice: 4199,
      stock: 16,
      minStockLevel: 4,
      reorderPoint: 8,
      sku: 'PF-DMB-023',
      images: [
        { url: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['dumbbells', 'weights', 'gym', 'fitness'],
      isFeatured: true,
      isTrending: true,
      soldCount: 63,
      ratingAverage: 4.8,
      ratingCount: 28
    },
    {
      name: 'PulseFit Fabric Resistance Bands (Set of 3)',
      shortDescription: 'Light, Medium & Heavy non-slip glute & mobility bands',
      description:
        'Woven elastic-cotton bands that never roll or snap during squats, warmups, and physical therapy routines.',
      category: categories['Sports & Fitness']._id,
      brand: brands['PulseFit']._id,
      price: 999,
      discountPrice: 699,
      stock: 70,
      minStockLevel: 12,
      reorderPoint: 20,
      sku: 'PF-BND-024',
      images: [
        { url: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['resistance bands', 'fitness', 'workout'],
      isFeatured: false,
      isTrending: false,
      soldCount: 165,
      ratingAverage: 4.7,
      ratingCount: 55
    },
    {
      name: 'VelvetGlow Mineral SPF 50 Invisible Sunscreen',
      shortDescription: 'Zero white cast, PA++++ broad spectrum gel-cream 50ml',
      description:
        'Lightweight niacinamide-infused daily sunscreen that absorbs rapidly with a velvety matte finish under makeup.',
      category: categories['Beauty & Personal Care']._id,
      brand: brands['VelvetGlow']._id,
      price: 899,
      discountPrice: 679,
      stock: 52,
      minStockLevel: 10,
      reorderPoint: 15,
      sku: 'VG-SPF-025',
      images: [
        { url: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['sunscreen', 'spf', 'skincare', 'beauty'],
      isFeatured: false,
      isTrending: true,
      soldCount: 139,
      ratingAverage: 4.8,
      ratingCount: 46
    },
    {
      name: 'ApexGear Bamboo Adjustable Desk Organizer & Book Stand',
      shortDescription: 'Multi-angle ergonomic book/tablet holder with pen tray',
      description:
        'Sustainably harvested bamboo reading stand and stationery organizer with 5 tilt angles for study and home offices.',
      category: categories['Books & Stationery']._id,
      brand: brands['ApexGear']._id,
      price: 1499,
      discountPrice: 1099,
      stock: 29,
      minStockLevel: 5,
      reorderPoint: 10,
      sku: 'APEX-ORG-026',
      images: [
        { url: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=800&q=80' }
      ],
      tags: ['desk', 'organizer', 'books', 'stationery'],
      isFeatured: false,
      isTrending: false,
      soldCount: 74,
      ratingAverage: 4.6,
      ratingCount: 20
    }
  ];

  for (const p of demoProducts) {
    const product = await Product.create({
      ...p,
      seller: seller._id,
      slug: uniqueSlug(p.name),
      approvalStatus: 'approved',
      isActive: true
    });
    await InventoryLog.create({
      product: product._id,
      seller: seller._id,
      changeType: 'initial',
      quantityChange: product.stock,
      previousStock: 0,
      newStock: product.stock,
      reason: 'Initial catalog seed',
      performedBy: sellerUser._id
    });
  }

  // Banners
  const existingBanners = await Banner.countDocuments();
  if (!existingBanners) {
    await Banner.insertMany([
      {
        title: 'Upgrade Your Everyday Tech & Style',
        subtitle: 'Curated electronics, fashion, and home essentials with verified fast delivery.',
        badge: 'NEW SEASON SALE',
        ctaText: 'Explore Deals',
        ctaLink: '/products',
        displayOrder: 1,
        isActive: true
      },
      {
        title: 'Flat 10% Off Your First Order',
        subtitle: 'Use coupon WELCOME10 at checkout on orders above ₹999.',
        badge: 'LIMITED OFFER',
        ctaText: 'Shop Bestsellers',
        ctaLink: '/products?sort=popularity',
        displayOrder: 2,
        isActive: true
      }
    ]);
  }

  // Coupons
  const existingCoupons = await Coupon.countDocuments();
  if (!existingCoupons) {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    await Coupon.insertMany([
      {
        code: 'WELCOME10',
        description: '10% off on orders above ₹999 (max ₹500)',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 999,
        maxDiscountAmount: 500,
        validUntil: nextYear,
        isActive: true
      },
      {
        code: 'FLAT200',
        description: 'Flat ₹200 off on orders above ₹1999',
        discountType: 'fixed',
        discountValue: 200,
        minOrderAmount: 1999,
        validUntil: nextYear,
        isActive: true
      }
    ]);
  }

  console.log('ShopEZ demo data seeded successfully.');
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDemoDataIfEmpty();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Demo seed failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDemoDataIfEmpty };
