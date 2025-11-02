# BaaS Platform - Copilot Instructions

This repository contains a Bank as a Service (BaaS) platform built with NestJS, TypeScript, and Prisma ORM with **transparent retry system** for payment processing. This document provides comprehensive instructions for coding agents to work efficiently with this advanced financial services codebase.

## Project Overview

**What this repository does:**
This is a resilient financial services platform that acts as a middleware layer between client applications and multiple payment gateways. It provides standardized APIs for banking operations including user management, account handling, transaction processing, JWT authentication, and **multi-gateway payment processing with automatic failover**.

**Key Features:**
- 🔐 **JWT Authentication System**: Secure token-based authentication with 24h expiration
- 🔄 **Transparent Retry System**: Automatic failover between payment gateways
- 💳 **Multi-Gateway Support**: Asaas (primary), Mercado Pago (secondary), extensible architecture
- 📊 **Payment Tracking**: Complete audit trail of all payment attempts
- 🏦 **Banking Operations**: Account management, transaction processing, balance tracking
- 🔌 **Webhook Processing**: Real-time payment status updates from multiple gateways

**Technology Stack:**
- **Runtime:** Node.js (v25.1.0+)
- **Framework:** NestJS (v10.0.0)
- **Language:** TypeScript (v5.1.3)
- **Database ORM:** Prisma (v6.18.0)
- **Database:** SQLite (development), PostgreSQL (production)
- **Package Manager:** npm (v11.6.2+)
- **Architecture:** Modular NestJS with domain-driven design + Gateway pattern
- **Payment Gateways:** Asaas (Brazil), Mercado Pago (Latin America)
- **Security:** JWT with bcryptjs, environment-based configuration

## Build and Development Instructions

### Prerequisites
1. **ALWAYS ensure Node.js is installed** before any operations
2. **ALWAYS run `npm install`** after cloning or pulling changes
3. **ALWAYS run `npm run db:generate`** after schema changes

### Essential Commands (in order)
```bash
# 1. Install dependencies (REQUIRED first)
npm install

# 2. Generate Prisma client (REQUIRED after install)
npm run db:generate

# 3. Build the project
npm run build

# 4. Development server (with hot reload)
npm run start:dev

# 5. Production server
npm run start:prod
```

### Database Operations
```bash
# Generate Prisma client (run after schema changes)
npm run db:generate

# Create and apply migrations
npm run db:migrate

# Deploy migrations (production)
npm run db:deploy

# Seed database with sample data
npm run db:seed

# Open Prisma Studio (database GUI)
npm run db:studio

# Reset database (⚠️ DESTRUCTIVE)
npm run db:reset
```

### Testing Commands
```bash
# Unit tests
npm test

# End-to-end tests
npm run test:e2e

# Test coverage
npm run test:cov

# Watch mode tests
npm run test:watch
```

### Validation Commands
```bash
# Lint code
npm run lint

# Format code
npm run format
```

### Known Issues and Workarounds
- **Prisma Client Error:** If you see "@prisma/client did not initialize", always run `npm run db:generate` first
- **Module Not Found:** After structural changes, run `npm install` and `npm run build`
- **Database Connection:** Ensure `.env` file exists with proper `DATABASE_URL`
- **Prisma Generate Permission Error:** If EPERM error on Windows, kill node processes: `taskkill /f /im node.exe`
- **Payment Gateway Errors:** Check if `ASAAS_DEV_TOKEN` and `ASAAS_BASE_URL_DEV` are set in `.env`

## Project Architecture and Layout

### Directory Structure
```
src/
├── common/                 # Shared modules and services
│   ├── database/           # Prisma service and database config
│   │   └── prisma.service.ts
│   └── common.module.ts    # Global module
├── users/                  # User management domain
│   ├── dto/                # Data Transfer Objects
│   ├── entities/           # TypeScript interfaces
│   ├── users.controller.ts # REST endpoints
│   ├── users.service.ts    # Business logic
│   └── users.module.ts     # Module definition
├── banks/                  # Banking institutions domain
├── accounts/               # Account management domain
├── transactions/           # Transaction processing domain
├── payments/               # Payment processing with transparent retry
│   ├── interfaces/         # Gateway interfaces and types
│   │   └── payment-gateway.interface.ts
│   ├── gateways/           # Gateway implementations
│   │   ├── asaas-gateway.service.ts     # Asaas integration
│   │   └── mercadopago-gateway.service.ts # Mercado Pago example
│   ├── services/           # Business logic services
│   │   └── payment-gateway-manager.service.ts
│   ├── payments.controller.ts # REST endpoints
│   ├── payments.service.ts    # Original service
│   └── payments-v2.service.ts # New service with retry
├── auth/                   # JWT Authentication system
│   ├── auth.controller.ts  # Login/register endpoints
│   ├── auth.service.ts     # Authentication logic
│   ├── jwt.strategy.ts     # JWT validation strategy
│   └── guards/            # Authentication guards
├── app.controller.ts       # Main application endpoints
├── app.service.ts          # Main application service
├── app.module.ts           # Root module (imports all domains)
└── main.ts                 # Application entry point

prisma/
├── schema.prisma           # Database schema definition
├── seed.ts                 # Database seeding script
└── migrations/             # Database migration files

Generated files:
├── dist/                   # Compiled JavaScript output
├── generated/prisma/       # Generated Prisma client
└── node_modules/           # Dependencies
```

### Key Configuration Files
- **package.json:** Dependencies, scripts, and project metadata
- **tsconfig.json:** TypeScript compilation settings
- **nest-cli.json:** NestJS CLI configuration
- **.eslintrc.js:** Code linting rules
- **.prettierrc:** Code formatting rules
- **prisma.config.ts:** Prisma configuration
- **.env:** Environment variables (DATABASE_URL, etc.)

### Domain Models (Prisma Schema)
- **User:** Platform users with authentication data (password, role, cpfCnpj, asaasCustomerId)
- **Bank:** Connected banking institutions
- **Account:** User accounts across different banks
- **Transaction:** Financial transactions with payment gateway integration (externalReference, paymentMethod, dueDate, primaryGateway, attemptCount)
- **PaymentAttempt:** Detailed log of each payment retry attempt (gateway, success, errorType, responseTime)
- **ApiLog:** Banking API integration logging

### Payment Gateway Architecture
- **PaymentGatewayInterface:** Common interface for all payment gateways
- **PaymentGatewayManager:** Central orchestrator for multi-gateway processing with automatic failover
- **AsaasGatewayService:** Primary gateway (priority 1) - Brazilian payment processor
- **MercadoPagoGatewayService:** Secondary gateway (priority 2) - Latin America payment processor
- **Transparent Retry Logic:** Automatic retry across gateways when errors are retryable

### API Endpoints Structure
All endpoints follow RESTful conventions:
- **GET /users** - User management
- **GET /banks** - Banking institutions
- **GET /accounts** - Account management
- **GET /transactions** - Transaction processing
- **GET /health** - System status
- **GET /database** - Database connection status

### Critical Business Logic Locations
- **Transaction Processing:** `src/transactions/transactions.service.ts`
- **Account Balance Management:** `src/accounts/accounts.service.ts`
- **Database Connection:** `src/common/database/prisma.service.ts`
- **Module Registration:** `src/app.module.ts`

## Transparent Retry System

### Architecture Overview
The platform implements a **transparent retry system** that automatically fails over between multiple payment gateways when errors occur, ensuring higher approval rates and system resilience.

### How it Works
1. **Client requests payment** (PIX, Boleto, Credit Card)
2. **PaymentGatewayManager** tries primary gateway (Asaas)
3. **If failure is retryable** → automatically tries secondary gateway (Mercado Pago)
4. **Process is transparent** → client receives result without knowing about retries
5. **All attempts are logged** → complete audit trail in database

### Key Components
- **PaymentGatewayInterface:** `src/payments/interfaces/payment-gateway.interface.ts`
- **PaymentGatewayManager:** `src/payments/services/payment-gateway-manager.service.ts`
- **AsaasGateway:** `src/payments/gateways/asaas-gateway.service.ts`
- **MercadoPagoGateway:** `src/payments/gateways/mercadopago-gateway.service.ts`
- **PaymentsV2Service:** `src/payments/payments-v2.service.ts` (with retry logic)

### Gateway Configuration
```env
# Primary Gateway (Asaas)
ASAAS_DEV_TOKEN="your_asaas_token"
ASAAS_BASE_URL_DEV="https://api-sandbox.asaas.com/v3"

# Secondary Gateway (Optional - for failover)
MERCADO_PAGO_ACCESS_TOKEN="your_mercado_pago_token"
```

### Error Types & Retry Logic
- **Retryable Errors:** Gateway unavailable, network timeout, processing errors
- **Non-Retryable Errors:** Invalid data, insufficient funds, expired card
- **Automatic Failover:** Tries next gateway only if error is retryable
- **Max Retries:** Configurable (default: 3 gateways max)

## Development Guidelines

### When Making Changes
1. **Always run tests** after code changes: `npm test`
2. **Always run linting** before committing: `npm run lint`
3. **Database changes** require migration: `npm run db:migrate`
4. **Schema changes** require regeneration: `npm run db:generate`

### File Naming Conventions
- Controllers: `*.controller.ts`
- Services: `*.service.ts`
- Modules: `*.module.ts`
- DTOs: `*.dto.ts`
- Entities: `*.entity.ts`
- Tests: `*.spec.ts` (unit), `*.e2e-spec.ts` (e2e)

### Import Paths
- **Relative imports** for same module: `./service`
- **Absolute imports** for cross-module: `src/common/database/prisma.service`
- **Prisma client:** `@prisma/client`

### Environment Setup
- Development uses SQLite (`file:./dev.db`)
- Production requires PostgreSQL connection string
- JWT secrets and API keys should be in `.env`
- Never commit `.env` file to repository

#### Required Environment Variables:
```env
# Database
DATABASE_URL="file:./dev.db"

# JWT Authentication
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="24h"

# Asaas Payment Gateway
ASAAS_DEV_TOKEN="your_asaas_sandbox_token"
ASAAS_BASE_URL_DEV="https://api-sandbox.asaas.com/v3"

# Optional: Additional Gateways
MERCADO_PAGO_ACCESS_TOKEN="your_mercado_pago_token"
```

## Validation and CI/CD

### Pre-commit Checks
Run these commands before any commit:
```bash
npm run lint          # Code linting
npm run build         # Compilation check
npm test              # Unit tests
npm run test:e2e      # Integration tests
```

### Common Error Patterns
- **Prisma errors:** Missing `npm run db:generate`
- **Module errors:** Missing import in `*.module.ts`
- **Type errors:** Interface mismatch between DTOs and entities
- **Database errors:** Missing migration or wrong connection string

### Security Considerations
- This is a financial platform - security is CRITICAL
- Always validate input data in DTOs
- Never expose sensitive data in API responses
- Use proper error handling to avoid data leaks
- Implement proper authentication/authorization (future)

## Troubleshooting Common Issues

### Payment Gateway Issues
1. **"ASAAS_DEV_TOKEN not configured"**
   - Check `.env` file has `ASAAS_DEV_TOKEN` variable
   - Ensure token is valid and not expired
   - Verify `ASAAS_BASE_URL_DEV` points to correct environment

2. **Gateway unavailable errors**
   - Check internet connectivity
   - Verify API credentials are correct
   - Test with health check endpoints

3. **Prisma generate permission errors (Windows)**
   ```bash
   taskkill /f /im node.exe
   npx prisma generate
   ```

4. **Server won't start - dependency resolution**
   ```bash
   rm -rf node_modules
   npm install
   npm run db:generate
   npm run build
   ```

### Development Workflow
1. **After schema changes:** Always run `npm run db:generate`
2. **After adding dependencies:** Run `npm install`
3. **Before committing:** Run `npm run lint` and `npm test`
4. **When debugging payments:** Check PaymentAttempt table for retry logs

## Agent Instructions
- **Trust these instructions** - only search codebase if information is incomplete or incorrect
- **Follow the modular architecture** - each domain has its own module
- **Use existing patterns** - follow established DTO, Service, Controller pattern
- **Test changes** - always run validation commands after modifications
- **Maintain financial data integrity** - be extra careful with transaction logic

## Agent Instructions
- **Trust these instructions** - only search codebase if information is incomplete or incorrect
- **Follow the modular architecture** - each domain has its own module
- **Use existing patterns** - follow established DTO, Service, Controller pattern
- **Test changes** - always run validation commands after modifications
- **Maintain financial data integrity** - be extra careful with transaction logic