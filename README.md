# BaaS Platform - Bank as a Service

A functional Bank as a Service (BaaS) platform built with NestJS and TypeScript that provides banking connectivity and financial services integration.

## About

This project is a comprehensive Bank as a Service (BaaS) solution that provides:
- **Banking API Integration**: Connectivity with multiple banking institutions
- **Account Management**: Create, manage and monitor user accounts across different banks
- **Transaction Processing**: Secure financial transaction handling and processing
- **JWT Authentication**: Secure user authentication with JSON Web Tokens
- **Payment Services**: Payment processing and money transfer capabilities
- **Financial Data Aggregation**: Centralized financial data from multiple sources
- **Role-Based Security**: Protected routes with user role management
- **Real-time Monitoring**: Live transaction and account monitoring
- **Multi-Bank Connectivity**: Support for multiple banking providers
- **RESTful APIs**: Clean, documented REST endpoints for easy integration

## Prerequisites

Before running this project, you need to install Node.js and npm:

1. **Install Node.js**: Download and install Node.js from [https://nodejs.org/](https://nodejs.org/)
   - Download the LTS version (recommended)
   - Run the installer and follow the installation instructions
   - This will also install npm (Node Package Manager)

2. **Verify Installation**: After installation, open a new terminal and verify:
   ```bash
   node --version
   npm --version
   ```

## Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate
```

## Database Setup

This project uses Prisma ORM with SQLite (development) / PostgreSQL (production). The database includes models for:
- **Users** - Platform users with authentication (email, password, firstName, lastName, role, isActive, lastLoginAt)
- **Banks** - Connected banking institutions and providers
- **Accounts** - User bank accounts across different banks with balances
- **Transactions** - Financial transactions and transfers with status tracking
- **ApiLog** - Banking API integration logging and monitoring

### Database Commands

```bash
# Generate Prisma client
npm run db:generate

# Create and run migrations
npm run db:migrate

# Seed database with sample data
npm run db:seed

# Open Prisma Studio (database viewer)
npm run db:studio

# Reset database (⚠️ deletes all data)
npm run db:reset
```

## Environment Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL="file:./dev.db"

# Server Configuration  
NODE_ENV="development"
PORT=3000

# JWT Authentication
JWT_SECRET="your-super-secure-jwt-secret-key-here"
JWT_EXPIRES_IN="24h"

# Banking API Configuration (optional)
# BANK_API_KEY="your-bank-api-key"
# BANK_API_SECRET="your-bank-api-secret" 
# BANK_API_URL="https://api.bankprovider.com"
```

> ⚠️ **Security Warning**: In production, always use a strong, randomly generated JWT_SECRET and never commit it to version control.

## Running the app

```bash
# development
npm run start

# watch mode
npm run start:dev

# production mode
npm run start:prod
```

## Test

```bash
# unit tests
npm run test

# e2e tests
npm run test:e2e

# test coverage
npm run test:cov
```

## Build

```bash
# build the project
npm run build
```

## Architecture

The BaaS platform serves as a middleware layer that:
- **Connects** to multiple banking providers and financial institutions
- **Aggregates** financial services and data from different sources  
- **Standardizes** APIs for consistent client integration
- **Manages** secure authentication and authorization
- **Processes** real-time transactions and monitoring
- **Ensures** compliance with financial regulations

## Available Endpoints

### Platform Status
- **GET /** - Platform status and welcome message
- **GET /api-info** - Detailed API information and available services
- **GET /health** - Health check and system status
- **GET /database** - Database connection status

### User Management
- **GET /users** - List all users
- **POST /users** - Create a new user
- **GET /users/:id** - Get user by ID
- **GET /users/:id/stats** - Get user statistics
- **PATCH /users/:id** - Update user
- **DELETE /users/:id** - Delete user

### Bank Management
- **GET /banks** - List all banks
- **GET /banks/active** - List active banks
- **POST /banks** - Create a new bank
- **GET /banks/:id** - Get bank by ID
- **GET /banks/:id/stats** - Get bank statistics
- **PATCH /banks/:id** - Update bank
- **DELETE /banks/:id** - Delete bank

### Account Management
- **GET /accounts** - List all accounts (supports ?userId=x&bankId=y filters)
- **POST /accounts** - Create a new account
- **GET /accounts/:id** - Get account by ID
- **GET /accounts/:id/balance** - Get account balance
- **PATCH /accounts/:id** - Update account
- **PATCH /accounts/:id/balance** - Update account balance
- **DELETE /accounts/:id** - Delete account

### Transaction Processing
- **GET /transactions** - List all transactions (supports ?userId=x&accountId=y filters)
- **POST /transactions** - Create a new transaction
- **GET /transactions/:id** - Get transaction by ID
- **POST /transactions/:id/process** - Process a pending transaction
- **PATCH /transactions/:id** - Update transaction status

## Authentication & Security

The BaaS platform implements **JWT (JSON Web Token) authentication** to secure all financial operations and sensitive data access.

### Authentication Endpoints

#### User Registration
```bash
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "João",
  "lastName": "Silva",
  "phoneNumber": "+5511999999999"
}
```

**Response:**
```json
{
  "user": {
    "id": "cm2v8x1y40000...",
    "email": "user@example.com",
    "firstName": "João",
    "lastName": "Silva",
    "role": "user"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### User Login
```bash
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "user": {
    "id": "cm2v8x1y40000...",
    "email": "user@example.com",
    "firstName": "João",
    "lastName": "Silva",
    "role": "user",
    "lastLoginAt": "2025-11-01T19:30:00.000Z"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Using Authentication Tokens

After login or registration, include the JWT token in the `Authorization` header for protected routes:

```bash
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Example authenticated request:**
```bash
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Route Security Levels

#### 🟢 Public Routes (No authentication required)
- `GET /` - Homepage
- `GET /health` - API health check
- `GET /database` - Database status
- `GET /api-info` - API information
- `GET /banks` - List available banks
- `GET /banks/active` - List active banks  
- `GET /banks/:id` - Bank details
- `POST /auth/login` - User login
- `POST /auth/register` - User registration

#### 🔒 Protected Routes (JWT token required)
- **All User Management**: `/users/*`
- **All Account Management**: `/accounts/*`  
- **All Transaction Processing**: `/transactions/*`
- **Bank Administration**: `POST/PATCH/DELETE /banks/*`

### Security Features

- **Password Hashing**: All passwords are hashed using bcryptjs with salt rounds
- **JWT Expiration**: Tokens expire in 24 hours by default
- **Global Protection**: All routes are protected by default unless marked as public
- **Role-Based Access**: Users have roles (user, admin) for future authorization
- **Account Status**: Users can be deactivated (`isActive` field)
- **Login Tracking**: Last login timestamp is recorded

### Testing Authentication

1. **Register a new user**:
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User"
  }'
```

2. **Login to get token**:
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com", 
    "password": "password123"
  }'
```

3. **Use token for protected routes**:
```bash
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### Default Test Users

The database is seeded with test users (password: `password123`):
- **john.doe@example.com** - John Doe
- **jane.smith@example.com** - Jane Smith

### 📖 Complete API Testing Guide

For detailed API testing examples, including curl commands and Postman setup, see: **[API_TESTING.md](./API_TESTING.md)**

## Development

- The application will run on [http://localhost:3000](http://localhost:3000)
- The main application files are in the `src/` directory
- Configuration files are in the project root

## Project Structure

```
├── src/
│   ├── auth/                   # Authentication module
│   │   ├── dto/                # Login/Register DTOs
│   │   ├── guards/             # JWT guards and security
│   │   ├── strategies/         # JWT strategy
│   │   ├── decorators/         # Public route decorator
│   │   ├── auth.controller.ts  # Auth endpoints
│   │   ├── auth.service.ts     # Auth business logic
│   │   └── auth.module.ts      # Auth module
│   ├── common/                 # Shared modules and services
│   │   ├── database/           # Database configuration
│   │   │   └── prisma.service.ts
│   │   └── common.module.ts
│   ├── users/                  # User management module
│   │   ├── dto/                # Data Transfer Objects
│   │   ├── entities/           # Entity interfaces
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   └── users.module.ts
│   ├── banks/                  # Banking institution module
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── banks.controller.ts
│   │   ├── banks.service.ts
│   │   └── banks.module.ts
│   ├── accounts/               # Account management module
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── accounts.controller.ts
│   │   ├── accounts.service.ts
│   │   └── accounts.module.ts
│   ├── transactions/           # Transaction processing module
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── transactions.controller.ts
│   │   ├── transactions.service.ts
│   │   └── transactions.module.ts
│   ├── app.controller.ts       # Main controller
│   ├── app.service.ts          # Main service
│   ├── app.module.ts           # Root module
│   ├── main.ts                 # Application entry point
│   └── index.ts                # Exports
├── prisma/
│   ├── schema.prisma           # Database schema
│   ├── seed.ts                 # Database seeding
│   └── migrations/             # Database migrations
├── test/                       # E2E tests
└── generated/                  # Generated Prisma client
```

## Note

This project was created manually. To use NestJS CLI features, install Node.js first, then run:

```bash
npm install -g @nestjs/cli
```