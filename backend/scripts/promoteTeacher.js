const prisma = require('../src/config/prisma');

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error('Usage: npm run teacher:promote -- <verified-google-email>');
  }

  const user = await prisma.user.update({
    where: { email },
    data: { role: 'TEACHER' },
    select: { id: true, email: true, role: true }
  });

  console.log(JSON.stringify({
    message: 'Teacher access granted.',
    user
  }));
}

main()
  .catch((error) => {
    if (error.code === 'P2025') {
      console.error('No user exists for that email.');
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
