#!/bin/bash

echo "Starting Sitemap URL Extractor..."
echo ""

# Start backend
echo "📦 Starting backend on http://localhost:4500..."
cd backend
npm run dev &
BACKEND_PID=$!

# Wait for backend to start
sleep 2

# Start frontend
echo "🎨 Starting frontend on http://localhost:5173..."
cd ../frontend
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ Both services started"
echo ""
echo "Backend:  http://localhost:4500"
echo "Frontend: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop both services"
echo ""

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID
