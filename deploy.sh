#!/bin/bash

# City Watch - Deployment Script
# This script helps set up and deploy City Watch

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
    exit 1
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

print_header() {
    echo ""
    echo -e "${YELLOW}================================${NC}"
    echo -e "${YELLOW}$1${NC}"
    echo -e "${YELLOW}================================${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"

    if command -v python3 &> /dev/null; then
        PYTHON_VERSION=$(python3 --version | cut -d' ' -f2)
        print_success "Python 3 found: $PYTHON_VERSION"
    else
        print_error "Python 3 is not installed"
    fi

    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_success "Node.js found: $NODE_VERSION"
    else
        print_error "Node.js is not installed"
    fi

    if command -v mongodb &> /dev/null || command -v mongod &> /dev/null; then
        print_success "MongoDB is installed"
    else
        print_info "MongoDB not found locally (may be using cloud service)"
    fi

    if command -v docker &> /dev/null; then
        DOCKER_VERSION=$(docker --version)
        print_success "Docker found: $DOCKER_VERSION"
    else
        print_info "Docker not found (optional for local development)"
    fi
}

# Setup backend
setup_backend() {
    print_header "Setting Up Backend"

    cd backend

    # Create virtual environment
    if [ ! -d "venv" ]; then
        print_info "Creating Python virtual environment..."
        python3 -m venv venv
        print_success "Virtual environment created"
    fi

    # Activate virtual environment
    source venv/bin/activate || . venv/Scripts/activate 2>/dev/null
    print_success "Virtual environment activated"

    # Install dependencies
    print_info "Installing Python dependencies..."
    pip install --quiet -r requirements.txt
    print_success "Dependencies installed"

    # Create .env if doesn't exist
    if [ ! -f ".env" ]; then
        cp .env.example .env
        print_success "Created .env file (please configure it)"
    fi

    cd ..
}

# Setup frontend
setup_frontend() {
    print_header "Setting Up Frontend"

    cd frontend

    # Install dependencies
    if [ ! -d "node_modules" ]; then
        print_info "Installing npm dependencies..."
        npm install --silent
        print_success "Dependencies installed"
    fi

    # Create .env.local if doesn't exist
    if [ ! -f ".env.local" ]; then
        cp .env.example .env.local
        print_success "Created .env.local file (please configure it)"
    fi

    cd ..
}

# Start services
start_services() {
    print_header "Starting Services"

    print_info "Starting backend on port 8000..."
    cd backend
    python3 -m uvicorn app.main:app --reload &
    BACKEND_PID=$!
    cd ..
    print_success "Backend started (PID: $BACKEND_PID)"

    sleep 2

    print_info "Starting frontend on port 5173..."
    cd frontend
    npm run dev &
    FRONTEND_PID=$!
    cd ..
    print_success "Frontend started (PID: $FRONTEND_PID)"

    echo ""
    echo -e "${GREEN}================================${NC}"
    echo -e "${GREEN} City Watch is Ready!${NC}"
    echo -e "${GREEN}================================${NC}"
    echo -e "Frontend:  ${YELLOW}http://localhost:5173${NC}"
    echo -e "Backend:   ${YELLOW}http://localhost:8000${NC}"
    echo -e "API Docs:  ${YELLOW}http://localhost:8000/docs${NC}"
    echo ""
}

# Docker deployment
docker_deploy() {
    print_header "Docker Deployment"

    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed"
    fi

    # Build images
    print_info "Building Docker images..."
    docker-compose build
    print_success "Docker images built"

    # Start services
    print_info "Starting Docker services..."
    docker-compose up -d
    print_success "Docker services started"

    echo ""
    echo -e "${GREEN}Docker containers are running${NC}"
    docker-compose ps
}

# Main menu
show_menu() {
    echo ""
    echo -e "${YELLOW}City Watch Deployment${NC}"
    echo "1. Setup and run locally"
    echo "2. Deploy with Docker"
    echo "3. Show quick start guide"
    echo "4. Exit"
    echo ""
}

# Main execution
main() {
    print_header "City Watch - Deployment Script"

    show_menu
    read -p "Select option (1-4): " choice

    case $choice in
        1)
            check_prerequisites
            setup_backend
            setup_frontend
            start_services
            ;;
        2)
            check_prerequisites
            docker_deploy
            ;;
        3)
            cat QUICKSTART.md
            ;;
        4)
            print_info "Exiting..."
            exit 0
            ;;
        *)
            print_error "Invalid option"
            ;;
    esac
}

# Run main function
main
