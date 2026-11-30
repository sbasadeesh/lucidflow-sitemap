@echo off
echo Starting Sitemap URL Extractor...
echo.

REM Start backend
echo [1/2] Starting backend on http://localhost:4500...
cd backend
start "Backend" npm run dev
cd ..

REM Wait for backend
timeout /t 2 /nobreak

REM Start frontend
echo [2/2] Starting frontend on http://localhost:5173...
cd frontend
start "Frontend" npm run dev
cd ..

echo.
echo All services started! Opening http://localhost:5173 in your browser...
echo.
timeout /t 2 /nobreak

REM Open browser (optional)
start http://localhost:5173
