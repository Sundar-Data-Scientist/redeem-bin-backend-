#!/usr/bin/env python3
"""
Simple startup script for the vulnerability scanner backend
"""
import os
import sys
import subprocess
import time

def check_dependencies():
    """Check if required dependencies are installed"""
    try:
        import fastapi
        import uvicorn
        import requests
        print("✓ Basic dependencies found")
        return True
    except ImportError as e:
        print(f"✗ Missing dependency: {e}")
        return False

def check_zap_connection():
    """Check if ZAP is running"""
    try:
        import requests
        response = requests.get("http://127.0.0.1:8081/JSON/core/view/version/", timeout=5)
        if response.status_code == 200:
            print("✓ ZAP is running")
            return True
        else:
            print("✗ ZAP returned error")
            return False
    except Exception as e:
        print(f"✗ ZAP not accessible: {e}")
        return False

def check_database():
    """Check database connection"""
    try:
        import psycopg2
        conn = psycopg2.connect(
            dbname='mydb',
            user='postgres', 
            password='Sundar@1506',
            host='localhost',
            port='5432',
            connect_timeout=5
        )
        conn.close()
        print("✓ Database connection successful")
        return True
    except Exception as e:
        print(f"✗ Database connection failed: {e}")
        return False

def start_server():
    """Start the FastAPI server"""
    print("\n🚀 Starting Vulnerability Scanner API...")
    try:
        import uvicorn
        from app import app
        uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
    except Exception as e:
        print(f"Failed to start server: {e}")
        return False

if __name__ == "__main__":
    print("🔍 Vulnerability Scanner Backend Startup")
    print("=" * 50)
    
    # Check system status
    print("\n📋 Checking system status...")
    deps_ok = check_dependencies()
    zap_ok = check_zap_connection()
    db_ok = check_database()
    
    print(f"\n📊 System Status:")
    print(f"Dependencies: {'✓' if deps_ok else '✗'}")
    print(f"ZAP Service: {'✓' if zap_ok else '✗'}")
    print(f"Database: {'✓' if db_ok else '✗'}")
    
    if not deps_ok:
        print("\n⚠️  Please install dependencies: pip install -r requirements.txt")
        sys.exit(1)
    
    if not zap_ok:
        print("\n⚠️  Please start OWASP ZAP on http://127.0.0.1:8081")
        print("   Download from: https://www.zaproxy.org/download/")
    
    if not db_ok:
        print("\n⚠️  Please ensure PostgreSQL is running with:")
        print("   Database: mydb")
        print("   User: postgres")
        print("   Password: Sundar@1506")
        print("   Host: localhost:5432")
    
    print(f"\n🌐 API will be available at: http://localhost:8000")
    print(f"📚 API docs at: http://localhost:8000/docs")
    
    # Start server regardless of ZAP/DB status for testing
    start_server()
