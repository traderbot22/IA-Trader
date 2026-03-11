#!/usr/bin/env python3
"""
TraderAI Pro Backend API Testing Suite
Tests all backend endpoints focusing on Visual Analysis functionality
"""

import asyncio
import base64
import io
import json
import time
import requests
from typing import Dict, Any, Optional
from PIL import Image, ImageDraw

# Test Configuration
BACKEND_URL = "https://crypto-signal-ai-13.preview.emergentagent.com"
API_BASE = f"{BACKEND_URL}/api"

class TestResults:
    def __init__(self):
        self.passed = []
        self.failed = []
        self.errors = []

    def add_pass(self, test_name: str, details: str = ""):
        self.passed.append(f"✅ {test_name}: {details}")
        
    def add_fail(self, test_name: str, error: str):
        self.failed.append(f"❌ {test_name}: {error}")
        self.errors.append(f"ERROR in {test_name}: {error}")

    def print_summary(self):
        print("\n" + "="*70)
        print("BACKEND API TEST RESULTS")
        print("="*70)
        
        if self.passed:
            print("\n✅ PASSED TESTS:")
            for test in self.passed:
                print(f"  {test}")
        
        if self.failed:
            print("\n❌ FAILED TESTS:")
            for test in self.failed:
                print(f"  {test}")
                
        print(f"\n📊 SUMMARY: {len(self.passed)} passed, {len(self.failed)} failed")
        return len(self.failed) == 0

def create_test_chart_image() -> str:
    """Create a simple test trading chart as base64"""
    # Create a 400x300 image with trading chart elements
    img = Image.new('RGB', (400, 300), color='white')
    draw = ImageDraw.Draw(img)
    
    # Draw a simple candlestick chart
    # Background
    draw.rectangle([50, 50, 350, 250], fill='#f8f9fa', outline='#dee2e6')
    
    # Price grid lines
    for i in range(5):
        y = 70 + i * 30
        draw.line([60, y, 340, y], fill='#e9ecef', width=1)
    
    # Time grid lines  
    for i in range(8):
        x = 70 + i * 35
        draw.line([x, 60, x, 240], fill='#e9ecef', width=1)
    
    # Draw candlesticks (simplified)
    candles = [
        (80, 120, 140, 160),   # x, open, high, low, close
        (115, 160, 170, 140, 165),
        (150, 165, 180, 155, 175),
        (185, 175, 185, 165, 170),
        (220, 170, 190, 160, 185),
        (255, 185, 195, 180, 190),
        (290, 190, 200, 185, 195)
    ]
    
    for i, candle in enumerate(candles):
        x = candle[0]
        if len(candle) == 5:
            _, open_p, high, low, close = candle
            # Determine color (green if close > open, red otherwise)
            color = '#28a745' if close > open_p else '#dc3545'
            
            # Draw high-low line
            draw.line([x, high, x, low], fill='#6c757d', width=1)
            
            # Draw body rectangle
            top = min(open_p, close)
            bottom = max(open_p, close)
            draw.rectangle([x-3, top, x+3, bottom], fill=color)
    
    # Add trend line
    draw.line([80, 180, 290, 160], fill='#007bff', width=2)
    
    # Add labels
    try:
        # Price labels
        draw.text((20, 80), "50k", fill='#6c757d')
        draw.text((20, 110), "48k", fill='#6c757d')
        draw.text((20, 140), "46k", fill='#6c757d')
        draw.text((20, 170), "44k", fill='#6c757d')
        draw.text((20, 200), "42k", fill='#6c757d')
        
        # Title
        draw.text((150, 30), "BTC/USD 4H Chart", fill='#343a40')
    except:
        pass  # Skip text if font issues
    
    # Convert to base64
    buffer = io.BytesIO()
    img.save(buffer, format='JPEG', quality=85)
    img_data = buffer.getvalue()
    return base64.b64encode(img_data).decode('utf-8')

def test_endpoint(method: str, endpoint: str, data: Optional[Dict] = None, 
                 expected_status: int = 200, timeout: int = 30) -> Dict[str, Any]:
    """Test an API endpoint and return response info"""
    url = f"{API_BASE}{endpoint}"
    
    try:
        if method.upper() == 'GET':
            response = requests.get(url, timeout=timeout)
        elif method.upper() == 'POST':
            headers = {'Content-Type': 'application/json'}
            response = requests.post(url, json=data, headers=headers, timeout=timeout)
        else:
            return {"success": False, "error": f"Unsupported method: {method}"}
            
        return {
            "success": response.status_code == expected_status,
            "status_code": response.status_code,
            "data": response.json() if response.headers.get('content-type', '').startswith('application/json') else response.text,
            "response_time": response.elapsed.total_seconds()
        }
    except requests.exceptions.Timeout:
        return {"success": False, "error": f"Timeout after {timeout}s"}
    except requests.exceptions.ConnectionError:
        return {"success": False, "error": "Connection failed"}
    except Exception as e:
        return {"success": False, "error": str(e)}

def run_focused_image_test():
    """Run focused image analysis endpoint test"""
    results = TestResults()
    
    print("🔧 Starting FOCUSED Image Analysis Re-Test...")
    print(f"🌐 Testing against: {BACKEND_URL}")
    print("📸 Focus: POST /api/analyze-image endpoint (RECENTLY FIXED)")
    
    # **HIGH PRIORITY** Image Analysis Endpoint
    print("\n📸 Testing Image Analysis Endpoint (FIXED - Re-Testing)...")
    
    # Create test image with visual features (not solid color)
    try:
        test_image_b64 = create_test_chart_image()
        print(f"✅ Created test chart image ({len(test_image_b64)} chars base64)")
        
        image_data = {
            "image_base64": test_image_b64,
            "content_type": "image/jpeg"
        }
        
        print("⏱️ Sending image analysis request (timeout: 60s)...")
        image_result = test_endpoint('POST', '/analyze-image', data=image_data, timeout=60)
        
        if image_result['success']:
            data = image_result['data']
            print(f"✅ Response received in {image_result['response_time']:.2f}s")
            
            # Check if this is a mock response (should NOT be)
            if 'mock_response' in data:
                results.add_fail("Image Analysis", "STILL RETURNING MOCK RESPONSE - Fix not working")
            elif isinstance(data, dict) and all(key in data for key in ['signal', 'confidence', 'trend', 'analysis']):
                signal = data.get('signal')
                confidence = data.get('confidence')
                trend = data.get('trend')
                analysis = data.get('analysis', '')[:100] + '...' if len(data.get('analysis', '')) > 100 else data.get('analysis', '')
                results.add_pass("Image Analysis", f"Signal: {signal}, Confidence: {confidence}%, Trend: {trend}")
                print(f"🎯 Analysis excerpt: {analysis}")
            else:
                results.add_fail("Image Analysis", f"Missing required response fields: {list(data.keys()) if isinstance(data, dict) else data}")
        else:
            results.add_fail("Image Analysis", image_result.get('error', 'Unknown error'))
            
    except Exception as e:
        results.add_fail("Image Analysis", f"Test setup error: {str(e)}")
    
    # Analysis History Endpoint
    print("\n📋 Testing Analysis History Endpoint...")
    history_result = test_endpoint('GET', '/analyze-history')
    if history_result['success']:
        data = history_result['data']
        if isinstance(data, dict) and 'analyses' in data:
            analyses_count = len(data.get('analyses', []))
            results.add_pass("Analysis History", f"Retrieved {analyses_count} past analyses")
            
            # Check recent analysis (should be from our test above)
            analyses = data.get('analyses', [])
            if analyses and len(analyses) > 0:
                recent = analyses[0]
                if 'analyzed_at' in recent:
                    print(f"📊 Most recent analysis: {recent.get('signal', 'N/A')} at {recent['analyzed_at']}")
        else:
            results.add_fail("Analysis History", f"Missing analyses field: {data}")
    else:
        results.add_fail("Analysis History", history_result.get('error', 'Unknown error'))
    
    return results

def run_all_tests():
    """Run comprehensive backend API tests"""
    results = TestResults()
    
    print("🔧 Starting TraderAI Pro Backend API Tests...")
    print(f"🌐 Testing against: {BACKEND_URL}")
    
    # Skip other tests and focus on image analysis if needed
    # Uncomment below for comprehensive testing
    
    # 1. Health Check
    print("\n📡 Testing Health Endpoint...")
    health_result = test_endpoint('GET', '/health')
    if health_result['success']:
        data = health_result['data']
        if isinstance(data, dict) and data.get('status') == 'ok':
            results.add_pass("Health Check", f"Status: {data['status']}")
        else:
            results.add_fail("Health Check", f"Unexpected response: {data}")
    else:
        results.add_fail("Health Check", health_result.get('error', 'Unknown error'))
    
    # 8. **HIGH PRIORITY** Image Analysis Endpoint
    print("\n📸 Testing Image Analysis Endpoint (HIGH PRIORITY)...")
    
    # Create test image
    try:
        test_image_b64 = create_test_chart_image()
        image_data = {
            "image_base64": test_image_b64,
            "content_type": "image/jpeg"
        }
        
        image_result = test_endpoint('POST', '/analyze-image', data=image_data, timeout=60)
        if image_result['success']:
            data = image_result['data']
            if isinstance(data, dict) and all(key in data for key in ['signal', 'confidence', 'trend', 'analysis']):
                signal = data.get('signal')
                confidence = data.get('confidence')
                trend = data.get('trend')
                results.add_pass("Image Analysis", f"Signal: {signal}, Confidence: {confidence}%, Trend: {trend}")
            else:
                results.add_fail("Image Analysis", f"Missing required response fields: {list(data.keys()) if isinstance(data, dict) else data}")
        else:
            results.add_fail("Image Analysis", image_result.get('error', 'Unknown error'))
            
    except Exception as e:
        results.add_fail("Image Analysis", f"Test setup error: {str(e)}")
    
    # 9. **HIGH PRIORITY** Analysis History Endpoint
    print("\n📋 Testing Analysis History Endpoint (HIGH PRIORITY)...")
    history_result = test_endpoint('GET', '/analyze-history')
    if history_result['success']:
        data = history_result['data']
        if isinstance(data, dict) and 'analyses' in data:
            analyses_count = len(data.get('analyses', []))
            results.add_pass("Analysis History", f"Retrieved {analyses_count} past analyses")
        else:
            results.add_fail("Analysis History", f"Missing analyses field: {data}")
    else:
        results.add_fail("Analysis History", history_result.get('error', 'Unknown error'))
    
    # 10. Test Image Analysis Error Handling
    print("\n🚫 Testing Image Analysis Error Handling...")
    
    # Test with invalid base64
    invalid_data = {
        "image_base64": "invalid_base64_string",
        "content_type": "image/jpeg"
    }
    
    invalid_result = test_endpoint('POST', '/analyze-image', data=invalid_data, expected_status=500)
    if invalid_result['success'] or invalid_result['status_code'] in [400, 422, 500]:
        results.add_pass("Image Analysis Error Handling", "Properly handles invalid input")
    else:
        results.add_fail("Image Analysis Error Handling", f"Unexpected status: {invalid_result['status_code']}")
    
    # Test with empty base64
    empty_data = {
        "image_base64": "",
        "content_type": "image/jpeg"
    }
    
    empty_result = test_endpoint('POST', '/analyze-image', data=empty_data, expected_status=500)
    if empty_result['success'] or empty_result['status_code'] in [400, 422, 500]:
        results.add_pass("Image Analysis Empty Input", "Properly handles empty input")
    else:
        results.add_fail("Image Analysis Empty Input", f"Unexpected status: {empty_result['status_code']}")
    
    # Print final results
    success = results.print_summary()
    
    # Additional diagnostic info
    if results.errors:
        print("\n🔍 DIAGNOSTIC INFORMATION:")
        for error in results.errors[:5]:  # Show first 5 errors
            print(f"  {error}")
    
    return success, results

if __name__ == "__main__":
    print("TraderAI Pro Backend Test Suite")
    print("=" * 50)
    
    # Run focused image analysis test as requested
    print("\n🎯 FOCUSED RE-TEST: Image Analysis Endpoint")
    print("=" * 50)
    
    focused_results = run_focused_image_test()
    
    print("\n" + "="*70)
    print("FOCUSED IMAGE ANALYSIS TEST RESULTS")
    print("="*70)
    
    if focused_results.passed:
        print("\n✅ PASSED TESTS:")
        for test in focused_results.passed:
            print(f"  {test}")
    
    if focused_results.failed:
        print("\n❌ FAILED TESTS:")
        for test in focused_results.failed:
            print(f"  {test}")
            
    print(f"\n📊 SUMMARY: {len(focused_results.passed)} passed, {len(focused_results.failed)} failed")
    
    if focused_results.errors:
        print("\n🔍 DIAGNOSTIC INFORMATION:")
        for error in focused_results.errors:
            print(f"  {error}")
    
    # Also run a quick health check
    print("\n" + "="*70)
    print("QUICK HEALTH CHECK - OTHER ENDPOINTS")
    print("="*70)
    
    quick_results = TestResults()
    
    # Health
    health_result = test_endpoint('GET', '/health')
    if health_result['success']:
        quick_results.add_pass("Health", "OK")
    else:
        quick_results.add_fail("Health", health_result.get('error', 'Unknown'))
    
    # Analysis History 
    history_result = test_endpoint('GET', '/analyze-history')
    if history_result['success']:
        data = history_result['data']
        analyses_count = len(data.get('analyses', [])) if isinstance(data, dict) else 0
        quick_results.add_pass("Analysis History", f"{analyses_count} records")
    else:
        quick_results.add_fail("Analysis History", history_result.get('error', 'Unknown'))
    
    if quick_results.passed:
        for test in quick_results.passed:
            print(f"  ✅ {test}")
    
    if quick_results.failed:
        for test in quick_results.failed:
            print(f"  ❌ {test}")
    
    print("\n" + "=" * 70)