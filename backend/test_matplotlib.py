#!/usr/bin/env python3
"""
Test script to verify matplotlib setup for spectrogram generation
"""

import os
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'

import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import matplotlib.pyplot as plt
import numpy as np
import base64
from io import BytesIO

def test_matplotlib_generation():
    """Test matplotlib image generation and base64 encoding"""
    try:
        print("🧪 Testing matplotlib setup...")
        
        # Create test data
        x = np.linspace(0, 10, 100)
        y = np.sin(x)
        
        # Create figure
        fig, axes = plt.subplots(2, 1, figsize=(10, 8))
        fig.suptitle('Matplotlib Test', fontsize=16, fontweight='bold')
        
        # Plot 1: Simple sine wave
        axes[0].plot(x, y, 'b-', linewidth=2)
        axes[0].set_title('Test Plot 1: Sine Wave')
        axes[0].set_xlabel('X')
        axes[0].set_ylabel('Y')
        axes[0].grid(True, alpha=0.3)
        
        # Plot 2: Spectrogram-like data
        t = np.linspace(0, 2, 1000)
        f = np.linspace(0, 100, 100)
        T, F = np.meshgrid(t, f)
        Z = np.sin(2 * np.pi * F * T) * np.exp(-T)
        
        im = axes[1].imshow(Z, aspect='auto', origin='lower', cmap='viridis')
        axes[1].set_title('Test Plot 2: Spectrogram-like Data')
        axes[1].set_xlabel('Time')
        axes[1].set_ylabel('Frequency')
        plt.colorbar(im, ax=axes[1])
        
        plt.tight_layout()
        
        # Convert to base64
        buffer = BytesIO()
        plt.savefig(buffer, format='png', dpi=150, bbox_inches='tight', 
                   facecolor='white', edgecolor='none')
        buffer.seek(0)
        image_base64 = base64.b64encode(buffer.getvalue()).decode()
        
        # Clean up
        plt.close(fig)
        buffer.close()
        
        # Test base64 data
        data_url = f"data:image/png;base64,{image_base64}"
        
        print("✅ Matplotlib test successful!")
        print(f"📊 Generated image size: {len(image_base64)} characters")
        print(f"🔗 Data URL length: {len(data_url)} characters")
        print(f"📝 Base64 starts with: {image_base64[:50]}...")
        
        # Save test image to file for verification
        with open('test_spectrogram.png', 'wb') as f:
            f.write(base64.b64decode(image_base64))
        print("💾 Test image saved as 'test_spectrogram.png'")
        
        return True, data_url
        
    except Exception as e:
        print(f"❌ Matplotlib test failed: {e}")
        import traceback
        print(f"📋 Traceback: {traceback.format_exc()}")
        return False, None

def test_librosa_import():
    """Test librosa import and basic functionality"""
    try:
        print("\n🧪 Testing librosa import...")
        import librosa
        print("✅ Librosa imported successfully!")
        
        # Test basic librosa functionality
        print("🧪 Testing librosa basic functions...")
        
        # Create test audio data
        sr = 22050
        duration = 1.0
        t = np.linspace(0, duration, int(sr * duration))
        y = np.sin(2 * np.pi * 440 * t)  # 440 Hz sine wave
        
        # Test STFT
        stft = librosa.stft(y)
        print(f"✅ STFT computed: shape {stft.shape}")
        
        # Test MFCC
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)
        print(f"✅ MFCC computed: shape {mfcc.shape}")
        
        return True
        
    except Exception as e:
        print(f"❌ Librosa test failed: {e}")
        import traceback
        print(f"📋 Traceback: {traceback.format_exc()}")
        return False

if __name__ == "__main__":
    print("🔧 Audio Tampering Analyzer - Dependency Test")
    print("=" * 50)
    
    # Test matplotlib
    matplotlib_ok, test_image = test_matplotlib_generation()
    
    # Test librosa
    librosa_ok = test_librosa_import()
    
    print("\n" + "=" * 50)
    print("📋 Test Results:")
    print(f"   Matplotlib: {'✅ PASS' if matplotlib_ok else '❌ FAIL'}")
    print(f"   Librosa: {'✅ PASS' if librosa_ok else '❌ FAIL'}")
    
    if matplotlib_ok and librosa_ok:
        print("\n🎉 All tests passed! Audio tampering analyzer should work correctly.")
    else:
        print("\n⚠️  Some tests failed. Please check the error messages above.")
        print("💡 Try running: pip install -r requirements.txt")
