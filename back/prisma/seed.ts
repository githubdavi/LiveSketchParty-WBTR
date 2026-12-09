
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminHash = await bcrypt.hash("Admin1234", 10);
  const playerHash = await bcrypt.hash("Joueur1234", 10);

  const users = [
    {
      username: "admin",
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
    {
      username: "joueur1",
      passwordHash: playerHash,
      role: Role.USER,
    },
    {
      username: "joueur2",
      passwordHash: playerHash,
      role: Role.USER,
    },
    {
      username: "joueur3",
      passwordHash: playerHash,
      role: Role.USER,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {
        passwordHash: user.passwordHash,
        role: user.role,
      },
      create: user,
    });
  }

  const rooms = [
    "Salon débutant",
    "Salon classique",
    "Salon expert",
  ];

  for (const name of rooms) {
    const room = await prisma.room.findFirst({
      where: { name },
    });

    if (!room) {
      await prisma.room.create({
        data: { name },
      });
    }
  }

  const words = [
    "chat",
    "chien",
    "maison",
    "soleil",
    "arbre",
    "voiture",
    "avion",
    "bateau",
    "pomme",
    "banane",
    "pizza",
    "guitare",
    "ordinateur",
    "telephone",
    "montagne",
    "nuage",
    "fleur",
    "poisson",
    "oiseau",
    "chapeau",
    "lunettes",
    "velo",
    "train",
    "chateau",
    "robot",
    "dinosaure",
    "parapluie",
    "ballon",
    "papillon",
    "tortue",
  ];

  await prisma.word.createMany({
    data: words.map((value) => ({ value })),
    skipDuplicates: true,
  });

  const news = [
    {
      title: "Bienvenue sur LiveSketch Party",
      content: "Rejoignez un salon et commencez à dessiner !",
    },
    {
      title: "Nouveau pack de mots",
      content: "30 mots sont disponibles pour vos parties.",
    },
    {
      title: "Tournoi de dessin",
      content: "Préparez vos crayons pour notre prochain tournoi.",
    },
  ];

  for (const article of news) {
    const existing = await prisma.news.findFirst({
      where: { title: article.title },
    });

    if (!existing) {
      await prisma.news.create({
        data: article,
      });
    }
  }

  console.log("Fixtures chargées avec succès");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
