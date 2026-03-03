#!/bin/bash

# City Watch - Installation Helper
# Makes the deployment script executable and provides setup instructions

chmod +x deploy.sh

echo "================================"
echo "City Watch - Quick Setup Guide"
echo "================================"
echo ""
echo "Option 1: Automated Setup"
echo "Run: ./deploy.sh"
echo ""
echo "Option 2: Manual Setup"
echo ""
echo "Backend:"
echo "  cd backend"
echo "  python -m venv venv"
echo "  source venv/bin/activate"
echo "  pip install -r requirements.txt"
echo "  cp .env.example .env"
echo "  python -m uvicorn app.main:app --reload"
echo ""
echo "Frontend (new terminal):"
echo "  cd frontend"
echo "  npm install"
echo "  cp .env.example .env.local"
echo "  npm run dev"
echo ""
echo "Option 3: Docker Deployment"
echo "Run: docker-compose up --build"
echo ""
echo "Visit: http://localhost:5173"
