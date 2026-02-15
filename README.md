# JWT Auth System

Production-style JWT auth system built with Nest.js, PostgreSQL, and Redis.

## Features

- Register and login
- Access and refresh tokens
- Role-based access (Admin/User)
- Password reset flow
- Docker setup

## Environment

Update values in .env as needed.

## Run locally

- Install dependencies
- Start PostgreSQL and Redis
- Run the API

## Run with Docker

Use docker-compose to build and run the API, PostgreSQL, and Redis.

## API Endpoints

- POST /auth/register
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- POST /auth/request-password-reset
- POST /auth/reset-password
- GET /auth/me
- GET /auth/admin
- GET /health

## Notes

The password reset endpoint returns a token for local testing. Replace this with an email delivery flow in production.
