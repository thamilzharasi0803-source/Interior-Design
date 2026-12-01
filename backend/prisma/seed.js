import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { FURNITURE_DATA } from '../../src/data/furnitureData.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding SQLite database...');

  // 1. Clean existing data
  await prisma.design.deleteMany();
  await prisma.furniture.deleteMany();
  await prisma.user.deleteMany();

  // 2. Seed Demo User
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('scandipassword123', salt);

  const demoUser = await prisma.user.create({
    data: {
      id: 'usr-scandi-01',
      fullName: 'Astrid Dahl',
      email: 'astrid.dahl@scandinaviandesign.com',
      passwordHash,
    },
  });
  console.log(`Created demo user: ${demoUser.email} (${demoUser.id})`);

  // 3. Seed All 18 Furniture Items
  for (const item of FURNITURE_DATA) {
    await prisma.furniture.create({
      data: {
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        price: parseFloat(item.price),
        imageUrl: item.image,
        modelUrl: item.modelUrl || null,
        width: parseFloat(item.dimensions.width),
        height: parseFloat(item.dimensions.height),
        depth: parseFloat(item.dimensions.depth),
        availableColors: JSON.stringify(item.colors || []),
        designer: item.designer,
        material: item.material,
        shape: item.shape || 'rounded-rect',
        featured: Boolean(item.featured),
        isNew: Boolean(item.isNew),
        rating: parseFloat(item.rating || 4.8),
        reviewsCount: parseInt(item.reviewsCount || 0, 10),
      },
    });
  }
  console.log(`Seeded ${FURNITURE_DATA.length} furniture items successfully.`);

  // 4. Seed Initial Saved Designs for Demo User
  const initialDesigns = [
    {
      id: 'design-nordic-living',
      userId: demoUser.id,
      designName: 'Stockholm Sunlit Salon',
      roomType: 'Living Room',
      thumbnail: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      furnitureItems: JSON.stringify([
        {
          instanceId: 'item-1',
          furnitureId: 'sofa-oslo-boucle',
          name: 'Oslo Modular Bouclé Sofa',
          x: 180,
          y: 120,
          rotation: 0,
          scale: 1,
          colorHex: '#EDE8E0',
          colorName: 'Warm Cream',
          width: 140,
          height: 70,
          shape: 'rounded-rect',
          image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=400&q=80',
        },
        {
          instanceId: 'item-2',
          furnitureId: 'table-copenhagen-coffee',
          name: 'Copenhagen Travertine Coffee Table',
          x: 210,
          y: 220,
          rotation: 0,
          scale: 1,
          colorHex: '#E8E1D5',
          colorName: 'Natural Beige Travertine',
          width: 85,
          height: 50,
          shape: 'rounded-rect',
          image: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
        },
        {
          instanceId: 'item-3',
          furnitureId: 'chair-stockholm-lounge',
          name: 'Stockholm Curved Oak Lounge Chair',
          x: 90,
          y: 200,
          rotation: 35,
          scale: 1,
          colorHex: '#F0ECE4',
          colorName: 'Natural Shearling',
          width: 60,
          height: 60,
          shape: 'circle',
          image: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=400&q=80',
        },
        {
          instanceId: 'item-4',
          furnitureId: 'decor-lumina-floor-lamp',
          name: 'Lumina Paper Shade Arc Floor Lamp',
          x: 350,
          y: 90,
          rotation: -20,
          scale: 1,
          colorHex: '#F4EFE6',
          colorName: 'Warm Washi & Brass',
          width: 45,
          height: 45,
          shape: 'circle',
          image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=400&q=80',
        }
      ]),
    },
    {
      id: 'design-copenhagen-suite',
      userId: demoUser.id,
      designName: 'Copenhagen Minimal Master Suite',
      roomType: 'Bedroom',
      thumbnail: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80',
      furnitureItems: JSON.stringify([
        {
          instanceId: 'item-bed',
          furnitureId: 'bed-visby-floating',
          name: 'Visby Floating Platform Bed',
          x: 180,
          y: 80,
          rotation: 0,
          scale: 1,
          colorHex: '#EBE5DA',
          colorName: 'Blonde Scandinavian Oak',
          width: 140,
          height: 130,
          shape: 'rect',
          image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=400&q=80',
        },
        {
          instanceId: 'item-sideboard',
          furnitureId: 'cupboard-aarhus-sideboard',
          name: 'Aarhus Tambour Credenza Sideboard',
          x: 185,
          y: 280,
          rotation: 0,
          scale: 1,
          colorHex: '#EBE4D8',
          colorName: 'White Oak Tambour',
          width: 130,
          height: 45,
          shape: 'rounded-rect',
          image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80',
        }
      ]),
    }
  ];

  for (const d of initialDesigns) {
    await prisma.design.create({ data: d });
  }
  console.log(`Seeded ${initialDesigns.length} demo room designs.`);

  console.log('Seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
