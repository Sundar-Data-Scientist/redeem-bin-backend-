# Authentication System Setup Guide

This guide explains how to set up and use the authentication system for the Email Scan Guardian application.

## Features

- **User Registration**: Create new accounts with username, email, and password
- **User Login**: Secure login with email and password
- **JWT Authentication**: Token-based authentication for API access
- **Protected Routes**: All application features require authentication
- **Password Validation**: Strong password requirements
- **Email Validation**: Proper email format validation
- **User Session Management**: Persistent login sessions

## Database Setup

The authentication system uses PostgreSQL with the following configuration:

```env
DB_NAME = mydb
DB_USER = postgres
DB_PASSWORD = Sundar@1506
DB_HOST = localhost
DB_PORT = 5432
```

### Database Tables

The system automatically creates the following tables:

1. **users** - Stores user account information
   - `id` (SERIAL PRIMARY KEY)
   - `username` (VARCHAR(100) UNIQUE)
   - `email` (VARCHAR(255) UNIQUE)
   - `password_hash` (VARCHAR(255))
   - `created_at` (TIMESTAMP)

2. **scan_results** - Existing vulnerability scan results
3. **scan_summary** - Existing scan summaries

## Backend Setup

### 1. Install Dependencies

```bash
cd backend
pip install PyJWT==2.8.0 email-validator==2.1.0
```

### 2. Environment Variables

Add the following to your `.env` file:

```env
JWT_SECRET=your-secret-key-change-in-production
JWT_ALGORITHM=HS256
JWT_EXPIRATION_HOURS=24
```

### 3. Start Backend

```bash
cd backend
python app.py
```

The backend will run on `http://localhost:8000`

## Frontend Setup

### 1. Install Dependencies

The frontend dependencies are already included in `package.json`.

### 2. Start Frontend

```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## API Endpoints

### Authentication Endpoints

- `POST /auth/signup` - Register a new user
- `POST /auth/login` - Login user
- `GET /auth/me` - Get current user information (protected)

### Request/Response Examples

#### Signup Request
```json
{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePass123",
  "repeat_password": "SecurePass123"
}
```

#### Login Request
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

#### Success Response
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "username": "john_doe",
    "email": "john@example.com",
    "created_at": "2024-01-01T00:00:00"
  }
}
```

## Password Requirements

- Minimum 6 characters
- Must contain at least one uppercase letter
- Must contain at least one lowercase letter
- Must contain at least one number

## Username Requirements

- Minimum 3 characters
- Maximum 50 characters
- Can only contain letters, numbers, and underscores

## Security Features

1. **Password Hashing**: Passwords are hashed using SHA-256
2. **JWT Tokens**: Secure token-based authentication
3. **Token Expiration**: Tokens expire after 24 hours
4. **Protected Routes**: All application routes require authentication
5. **Input Validation**: Comprehensive form validation
6. **Email Uniqueness**: Each email can only be used once
7. **Username Uniqueness**: Each username can only be used once

## Usage Flow

1. **First Time Users**:
   - Navigate to `/signup`
   - Create account with username, email, and password
   - Automatically logged in and redirected to home

2. **Returning Users**:
   - Navigate to `/login`
   - Enter email and password
   - Redirected to the page they were trying to access

3. **Protected Pages**:
   - All application features require authentication
   - Unauthenticated users are redirected to login
   - After login, users are redirected to their intended destination

4. **Logout**:
   - Click the user avatar in the top-right corner
   - Select "Log out"
   - Redirected to login page

## Troubleshooting

### Common Issues

1. **Database Connection Error**:
   - Ensure PostgreSQL is running
   - Verify database credentials in `.env`
   - Check if database `mydb` exists

2. **JWT Token Errors**:
   - Ensure `JWT_SECRET` is set in environment
   - Check token expiration (24 hours default)

3. **Email Already Exists**:
   - Each email can only be used for one account
   - Use a different email or reset password

4. **Username Already Taken**:
   - Each username must be unique
   - Choose a different username

### Development Tips

1. **Clear Browser Storage**: Clear localStorage to reset authentication state
2. **Check Network Tab**: Monitor API requests for authentication errors
3. **Backend Logs**: Check console for detailed error messages
4. **Database Queries**: Use pgAdmin or psql to inspect user data

## Production Considerations

1. **Change JWT Secret**: Use a strong, unique secret in production
2. **HTTPS**: Always use HTTPS in production
3. **Password Policy**: Consider implementing stronger password requirements
4. **Rate Limiting**: Add rate limiting for login attempts
5. **Email Verification**: Consider adding email verification
6. **Password Reset**: Implement password reset functionality
7. **Session Management**: Consider shorter token expiration times

## File Structure

```
email-scan-guardian/
├── backend/
│   ├── app.py                 # Main backend with auth endpoints
│   └── requirements.txt       # Updated with auth dependencies
├── src/
│   ├── pages/
│   │   ├── Login.tsx         # Login page component
│   │   └── Signup.tsx        # Signup page component
│   ├── contexts/
│   │   └── AuthContext.tsx   # Authentication context
│   ├── components/
│   │   └── ProtectedRoute.tsx # Route protection component
│   └── App.tsx               # Updated with auth routes
└── AUTHENTICATION_SETUP.md   # This file
```
