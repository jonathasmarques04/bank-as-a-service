import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding BaaS database...');

  // Create sample banks
  const banks = await Promise.all([
    prisma.bank.create({
      data: {
        name: 'First National Bank',
        code: 'FNB001',
        country: 'USA',
        apiUrl: 'https://api.firstnational.com',
        isActive: true,
      },
    }),
    prisma.bank.create({
      data: {
        name: 'Global Trust Bank',
        code: 'GTB002',
        country: 'USA',
        apiUrl: 'https://api.globaltrust.com',
        isActive: true,
      },
    }),
    prisma.bank.create({
      data: {
        name: 'Digital Banking Corp',
        code: 'DBC003',
        country: 'USA',
        apiUrl: 'https://api.digitalbanking.com',
        isActive: true,
      },
    }),
  ]);

  console.log(`✅ Created ${banks.length} banks`);

  // Create sample users with default passwords
  const bcrypt = require('bcryptjs');
  const defaultPassword = await bcrypt.hash('password123', 10);
  
  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: 'john.doe@example.com',
        password: defaultPassword,
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '+1234567890',
      },
    }),
    prisma.user.create({
      data: {
        email: 'jane.smith@example.com',
        password: defaultPassword,
        firstName: 'Jane',
        lastName: 'Smith',
        phoneNumber: '+1987654321',
      },
    }),
  ]);

  console.log(`✅ Created ${users.length} users`);

  // Create sample accounts
  const accounts = await Promise.all([
    prisma.account.create({
      data: {
        accountNumber: 'ACC001001',
        accountType: 'CHECKING',
        balance: 5000.00,
        currency: 'USD',
        userId: users[0].id,
        bankId: banks[0].id,
      },
    }),
    prisma.account.create({
      data: {
        accountNumber: 'ACC001002',
        accountType: 'SAVINGS',
        balance: 15000.00,
        currency: 'USD',
        userId: users[0].id,
        bankId: banks[1].id,
      },
    }),
    prisma.account.create({
      data: {
        accountNumber: 'ACC002001',
        accountType: 'CHECKING',
        balance: 2500.00,
        currency: 'USD',
        userId: users[1].id,
        bankId: banks[0].id,
      },
    }),
  ]);

  console.log(`✅ Created ${accounts.length} accounts`);

  // Create sample transactions
  const transactions = await Promise.all([
    prisma.transaction.create({
      data: {
        amount: 100.00,
        currency: 'USD',
        description: 'Initial deposit',
        reference: 'TXN001',
        status: 'COMPLETED',
        transactionType: 'DEPOSIT',
        userId: users[0].id,
        toAccountId: accounts[0].id,
        processedAt: new Date(),
      },
    }),
    prisma.transaction.create({
      data: {
        amount: 250.00,
        currency: 'USD',
        description: 'Transfer to savings',
        reference: 'TXN002',
        status: 'COMPLETED',
        transactionType: 'TRANSFER',
        userId: users[0].id,
        fromAccountId: accounts[0].id,
        toAccountId: accounts[1].id,
        processedAt: new Date(),
      },
    }),
  ]);

  console.log(`✅ Created ${transactions.length} transactions`);

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });