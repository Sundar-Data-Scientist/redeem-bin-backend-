#!/usr/bin/env python3
"""
Test script for the authentication system
"""

import requests
import json

BASE_URL = "http://localhost:8000"

def test_health():
    """Test if the server is running"""
    try:
        response = requests.get(f"{BASE_URL}/health")
        print(f"✅ Health check: {response.status_code}")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ Health check failed: {e}")
        return False

def test_signup():
    """Test user signup"""
    signup_data = {
        "username": "testuser",
        "email": "test@example.com",
        "password": "TestPass123",
        "repeat_password": "TestPass123"
    }
    
    try:
        response = requests.post(f"{BASE_URL}/auth/signup", json=signup_data)
        print(f"✅ Signup: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   User ID: {data['user']['id']}")
            print(f"   Username: {data['user']['username']}")
            print(f"   Token: {data['access_token'][:20]}...")
            return data['access_token']
        else:
            print(f"   Error: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Signup failed: {e}")
        return None

def test_login():
    """Test user login"""
    login_data = {
        "email": "test@example.com",
        "password": "TestPass123"
    }
    
    try:
        response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
        print(f"✅ Login: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   User ID: {data['user']['id']}")
            print(f"   Username: {data['user']['username']}")
            print(f"   Token: {data['access_token'][:20]}...")
            return data['access_token']
        else:
            print(f"   Error: {response.text}")
            return None
    except Exception as e:
        print(f"❌ Login failed: {e}")
        return None

def test_me_endpoint(token):
    """Test the /auth/me endpoint"""
    headers = {"Authorization": f"Bearer {token}"}
    
    try:
        response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
        print(f"✅ /auth/me: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   User ID: {data['id']}")
            print(f"   Username: {data['username']}")
            print(f"   Email: {data['email']}")
            return True
        else:
            print(f"   Error: {response.text}")
            return False
    except Exception as e:
        print(f"❌ /auth/me failed: {e}")
        return False

def test_invalid_token():
    """Test with invalid token"""
    headers = {"Authorization": "Bearer invalid_token"}
    
    try:
        response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
        print(f"✅ Invalid token test: {response.status_code} (expected 401)")
        return response.status_code == 401
    except Exception as e:
        print(f"❌ Invalid token test failed: {e}")
        return False

def main():
    print("🔐 Testing Authentication System")
    print("=" * 40)
    
    # Test health
    if not test_health():
        print("❌ Server is not running. Please start the backend first.")
        return
    
    print()
    
    # Test signup
    token = test_signup()
    if not token:
        print("❌ Signup failed")
        return
    
    print()
    
    # Test login
    login_token = test_login()
    if not login_token:
        print("❌ Login failed")
        return
    
    print()
    
    # Test /auth/me with valid token
    if not test_me_endpoint(token):
        print("❌ /auth/me failed")
        return
    
    print()
    
    # Test invalid token
    if not test_invalid_token():
        print("❌ Invalid token test failed")
        return
    
    print()
    print("🎉 All authentication tests passed!")
    print("✅ The authentication system is working correctly.")

if __name__ == "__main__":
    main()
