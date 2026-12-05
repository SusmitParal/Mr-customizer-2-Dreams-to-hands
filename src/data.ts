import { Product } from './types';

export const PRODUCTS: Product[] = [
  // T-Shirts
  {
    id: '1',
    name: 'Premium Oversized Tee',
    description: '100% heavy cotton with a structured fit.',
    price: 499,
    image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&q=80&w=800',
    category: 'T-Shirts',
    colors: ['#FFFFFF', '#000000', '#4A4A4A', '#2D3436'],
    stock: 25
  },
  {
    id: '4',
    name: 'Streetwear Box Tee',
    description: 'Heavyweight combed cotton with drop shoulders.',
    price: 599,
    image: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&q=80&w=800',
    category: 'T-Shirts',
    colors: ['#000000', '#FFFFFF', '#C46D4E'],
    stock: 15
  },
  {
    id: '7',
    name: 'Studio Essential Polo',
    description: 'Breathable pique knit ready for custom embroidery.',
    price: 649,
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=800',
    category: 'T-Shirts',
    colors: ['#F9F6F0', '#2B2927', '#964B32'],
    stock: 30
  },
  {
    id: '8',
    name: 'Graphic Crewneck Tee',
    description: 'Soft washed jersey built for vibrant prints.',
    price: 549,
    image: 'https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&q=80&w=800',
    category: 'T-Shirts',
    colors: ['#FFFFFF', '#2B2927'],
    stock: 20
  },

  // Water Bottles
  {
    id: '9',
    name: 'Copper Matte Flask',
    description: 'Double-walled insulated steel bottle with laser engraving.',
    price: 449,
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&q=80&w=800',
    category: 'Water Bottles',
    colors: ['#C46D4E', '#2B2927', '#F9F6F0'],
    stock: 40
  },
  {
    id: '10',
    name: 'Sport Sipper Bottle',
    description: 'Lightweight BPA-free bottle with custom wrap print.',
    price: 349,
    image: 'https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&q=80&w=800',
    category: 'Water Bottles',
    colors: ['#000000', '#FFFFFF', '#C46D4E'],
    stock: 35
  },
  {
    id: '11',
    name: 'Travel Thermo Tumbler',
    description: 'Keeps beverages hot or cold for 12 hours.',
    price: 599,
    image: 'https://images.unsplash.com/photo-1570831739435-6601aa3fa4fb?auto=format&fit=crop&q=80&w=800',
    category: 'Water Bottles',
    colors: ['#2B2927', '#964B32'],
    stock: 25
  },

  // Keychains
  {
    id: '2',
    name: 'Acrylic Photo Keychain',
    description: 'Custom laser-cut acrylic with vibrant UV printing.',
    price: 149,
    image: 'https://images.unsplash.com/photo-1629131726692-1accd0c93fd0?auto=format&fit=crop&q=80&w=800',
    category: 'Keychains',
    colors: ['#C46D4E', '#2B2927', '#FFFFFF'],
    stock: 50
  },
  {
    id: '5',
    name: 'Metallic Key Tag',
    description: 'Engraved aluminum with a brushed finish.',
    price: 199,
    image: 'https://images.unsplash.com/photo-1598440445405-b04092b32943?auto=format&fit=crop&q=80&w=800',
    category: 'Keychains',
    colors: ['#B2BEC3', '#2D3436', '#FFD700'],
    stock: 30
  },
  {
    id: '12',
    name: 'Leather Loop Keyring',
    description: 'Stitched faux-leather tag with custom initials.',
    price: 229,
    image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&q=80&w=800',
    category: 'Keychains',
    colors: ['#964B32', '#2B2927'],
    stock: 45
  },

  // Mugs
  {
    id: '13',
    name: 'Ceramic Studio Mug',
    description: 'Glossy 350ml mug with full wrap-around print.',
    price: 299,
    image: 'https://images.unsplash.com/photo-1514228742587-6b1558fbed20?auto=format&fit=crop&q=80&w=800',
    category: 'Mugs',
    colors: ['#FFFFFF', '#2B2927', '#C46D4E'],
    stock: 60
  },
  {
    id: '14',
    name: 'Magic Reveal Mug',
    description: 'Heat-sensitive matte mug that reveals your photo.',
    price: 399,
    image: 'https://images.unsplash.com/photo-1577937927133-66ef06acdf18?auto=format&fit=crop&q=80&w=800',
    category: 'Mugs',
    colors: ['#000000', '#964B32'],
    stock: 30
  },
  {
    id: '15',
    name: 'Enamel Camp Mug',
    description: 'Durable lightweight mug for studio and travel.',
    price: 349,
    image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=800',
    category: 'Mugs',
    colors: ['#F9F6F0', '#C46D4E'],
    stock: 25
  },

  // Add-ons
  {
    id: '3',
    name: 'Custom Patch Set',
    description: 'Embroidered iron-on patches for your studio gear.',
    price: 129,
    image: 'https://images.unsplash.com/photo-1590156221122-c446526367ec?auto=format&fit=crop&q=80&w=800',
    category: 'Add-ons',
    colors: ['#C46D4E', '#000000'],
    stock: 100
  },
  {
    id: '6',
    name: 'Sticker Bomb Pack',
    description: 'Weatherproof vinyl stickers with custom artwork.',
    price: 99,
    image: 'https://images.unsplash.com/photo-1572375927902-1c09e2d5c58b?auto=format&fit=crop&q=80&w=800',
    category: 'Add-ons',
    colors: ['#C46D4E', '#2B2927'],
    stock: 200
  },
  {
    id: '16',
    name: 'Gift Wrap Ribbon Kit',
    description: 'Premium kraft box & copper ribbon packaging.',
    price: 79,
    image: 'https://images.unsplash.com/photo-1549465220-1d8c9d9c6713?auto=format&fit=crop&q=80&w=800',
    category: 'Add-ons',
    colors: ['#C46D4E', '#F9F6F0'],
    stock: 150
  }
];
