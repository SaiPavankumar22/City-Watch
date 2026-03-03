#!/bin/bash
# City Watch - Pre-Testing Verification Script
# Run this before testing to ensure everything is set up correctly

set -e

echo "════════════════════════════════════════════════════════════"
echo "   City Watch - Pre-Testing Verification Script"
echo "════════════════════════════════════════════════════════════"
echo ""

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check function
check() {
  if eval "$1"; then
    echo -e "${GREEN}✓${NC} $2"
    return 0
  else
    echo -e "${RED}✗${NC} $2"
    return 1
  fi
}

# 1. Check directory structure
echo "1. Checking directory structure..."
check "[ -d 'backend' ]" "backend/ directory exists"
check "[ -d 'frontend' ]" "frontend/ directory exists"
check "[ -d 'backend/app' ]" "backend/app/ directory exists"
check "[ -d 'frontend/src' ]" "frontend/src/ directory exists"
echo ""

# 2. Check key files exist
echo "2. Checking key files..."
check "[ -f 'backend/app/routes/complaints.py' ]" "complaints.py exists"
check "[ -f 'backend/app/routes/departments.py' ]" "departments.py exists"
check "[ -f 'frontend/src/api/services.js' ]" "services.js exists"
check "[ -f 'frontend/src/pages/DepartmentAdminDashboard.jsx' ]" "DepartmentAdminDashboard.jsx exists"
check "[ -f 'backend/requirements.txt' ]" "requirements.txt exists"
check "[ -f 'frontend/package.json' ]" "package.json exists"
echo ""

# 3. Check Python virtual environment
echo "3. Checking Python environment..."
if [ -d 'backend/venv' ]; then
  echo -e "${GREEN}✓${NC} Python venv exists"
  if [ -f 'backend/venv/bin/python' ] || [ -f 'backend/venv/Scripts/python.exe' ]; then
    echo -e "${GREEN}✓${NC} Python executable found"
  else
    echo -e "${RED}✗${NC} Python executable not found in venv"
  fi
else
  echo -e "${YELLOW}⚠${NC} Python venv not found. Create with: cd backend && python -m venv venv"
fi
echo ""

# 4. Check uploads directory
echo "4. Checking uploads directory..."
if mkdir -p backend/uploads 2>/dev/null; then
  echo -e "${GREEN}✓${NC} uploads/ directory ready"
  check "[ -w 'backend/uploads' ]" "uploads/ is writable"
else
  echo -e "${RED}✗${NC} Cannot create/access uploads/ directory"
fi
echo ""

# 5. Check MongoDB connection (if mongosh is available)
echo "5. Checking MongoDB..."
if command -v mongosh &> /dev/null || command -v mongo &> /dev/null; then
  echo -e "${GREEN}✓${NC} MongoDB client found"
  echo "  (Make sure MongoDB server is running on localhost:27017)"
else
  echo -e "${YELLOW}⚠${NC} MongoDB client not found. Install mongosh or MongoDB Community"
fi
echo ""

# 6. Check Node.js (for frontend)
echo "6. Checking Node.js environment..."
if command -v node &> /dev/null; then
  node_version=$(node -v)
  echo -e "${GREEN}✓${NC} Node.js installed: $node_version"
  
  if command -v npm &> /dev/null; then
    npm_version=$(npm -v)
    echo -e "${GREEN}✓${NC} npm installed: $npm_version"
  else
    echo -e "${RED}✗${NC} npm not found"
  fi
else
  echo -e "${RED}✗${NC} Node.js not installed"
fi
echo ""

# 7. Check key changes were applied
echo "7. Verifying code changes..."

# Check if complains.py has correct image storage
if grep -q 'image_url = filename' backend/app/routes/complaints.py; then
  echo -e "${GREEN}✓${NC} Image storage fix applied (complaints.py)"
else
  echo -e "${RED}✗${NC} Image storage fix NOT found in complaints.py"
fi

# Check if services.js has correct toImageUrl
if grep -q 'STATIC_BASE}/uploads/' frontend/src/api/services.js; then
  echo -e "${GREEN}✓${NC} URL construction fix applied (services.js)"
else
  echo -e "${RED}✗${NC} URL construction fix NOT found in services.js"
fi

# Check if DepartmentAdminDashboard was simplified
if grep -q 'New Complaints' frontend/src/pages/DepartmentAdminDashboard.jsx; then
  echo -e "${GREEN}✓${NC} Dashboard simplification applied"
else
  echo -e "${RED}✗${NC} Dashboard simplification NOT found"
fi
echo ""

# 8. Check documentation
echo "8. Checking documentation..."
check "[ -f 'FIXES_APPLIED.md' ]" "FIXES_APPLIED.md exists"
check "[ -f 'TESTING_GUIDE.md' ]" "TESTING_GUIDE.md exists"
check "[ -f 'CHANGES_SUMMARY.md' ]" "CHANGES_SUMMARY.md exists"
check "[ -f 'FLOW_DIAGRAMS.md' ]" "FLOW_DIAGRAMS.md exists"
echo ""

# Summary
echo "════════════════════════════════════════════════════════════"
echo "   Verification Complete"
echo "════════════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo "1. Start MongoDB: mongosh (or your MongoDB server)"
echo "2. Start Backend:"
echo "   cd backend"
echo "   source venv/bin/activate  # or: venv\Scripts\activate (Windows)"
echo "   python -m uvicorn app.main:app --reload"
echo "3. Start Frontend (in new terminal):"
echo "   cd frontend"
echo "   npm install  # if not done"
echo "   npm run dev"
echo "4. Open http://localhost:5173"
echo ""
echo "Need help? See:"
echo "  - TESTING_GUIDE.md for step-by-step testing"
echo "  - FIXES_APPLIED.md for detailed explanations"
echo "  - FLOW_DIAGRAMS.md for visual understanding"
echo ""
