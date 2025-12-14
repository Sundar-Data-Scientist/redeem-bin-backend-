#!/usr/bin/env python3
"""
Installation script for Audio Tampering Analyzer dependencies
Run this script to install the required packages for audio analysis
"""

import subprocess
import sys
import os

def install_package(package):
    """Install a package using pip"""
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", package])
        print(f"✅ Successfully installed {package}")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install {package}: {e}")
        return False

def main():
    print("🔧 Installing Audio Tampering Analyzer Dependencies...")
    print("=" * 60)
    
    # Required packages for audio tampering analysis
    packages = [
        "scikit-learn==1.3.2",
        "scipy==1.11.4", 
        "matplotlib==3.8.2",
        "librosa==0.10.1",
        "transformers>=4.50.0",
        "torch>=2.1.0",
        "numpy==1.26.2"
    ]
    
    failed_packages = []
    
    for package in packages:
        print(f"\n📦 Installing {package}...")
        if not install_package(package):
            failed_packages.append(package)
    
    print("\n" + "=" * 60)
    
    if failed_packages:
        print("❌ Some packages failed to install:")
        for package in failed_packages:
            print(f"   - {package}")
        print("\n💡 Try installing them manually:")
        for package in failed_packages:
            print(f"   pip install {package}")
        return False
    else:
        print("✅ All packages installed successfully!")
        print("\n🚀 Audio Tampering Analyzer is ready to use!")
        print("\n📋 Next steps:")
        print("   1. Start the backend server: python app.py")
        print("   2. Upload audio files for tampering analysis")
        print("   3. View detailed forensic reports and spectrograms")
        return True

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
