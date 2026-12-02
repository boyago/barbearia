/* Preenche a imagem dos serviços que ainda não têm uma, a partir do nome. Uso: npx tsx prisma/fill-images.ts */
import { PrismaClient } from '@prisma/client';
import { guessServiceImage } from '../src/lib/images';

const prisma = new PrismaClient();

async function main() {
  const services = await prisma.service.findMany({ where: { image: '' } });
  for (const s of services) {
    const image = guessServiceImage(s.name);
    if (image) await prisma.service.update({ where: { id: s.id }, data: { image } });
  }
  console.log(`Imagens definidas para ${services.length} serviço(s).`);
}

main().finally(() => prisma.$disconnect());
