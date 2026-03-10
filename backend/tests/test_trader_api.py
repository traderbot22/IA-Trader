"""Backend API tests for AI Trader app"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s

# Health
def test_health(api):
    r = api.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200
    data = r.json()
    assert data.get("status") == "ok"
    print(f"Health: {data}")

# Settings
def test_get_settings(api):
    r = api.get(f"{BASE_URL}/api/settings")
    assert r.status_code == 200
    data = r.json()
    assert "has_keys" in data
    print(f"Settings has_keys: {data['has_keys']}")

def test_save_settings(api):
    r = api.post(f"{BASE_URL}/api/settings", json={
        "binance_api_key": "CkN0f9uqD0tZYZx4oEgW6xkpJsVpbjkqgKcS2I4ZnSjbhB2AGoHFhmHS9CAe40x5",
        "binance_secret_key": "psO9rpoeDD1E3sZT6ClxMJVQPoe6WhV6dCuPGxAX2crXAOJsVUKs3ETVHcTIgSu8"
    })
    assert r.status_code == 200
    assert r.json().get("success") is True

def test_settings_has_keys_after_save(api):
    r = api.get(f"{BASE_URL}/api/settings")
    assert r.status_code == 200
    assert r.json().get("has_keys") is True

def test_connection_test(api):
    r = api.post(f"{BASE_URL}/api/settings/test")
    assert r.status_code == 200
    data = r.json()
    assert data.get("success") is True
    print(f"Connection test: {data}")

# Market Data
def test_prices(api):
    r = api.get(f"{BASE_URL}/api/prices")
    assert r.status_code == 200
    data = r.json()
    assert "BTCUSDT" in data
    assert "ETHUSDT" in data
    price = data["BTCUSDT"]["price"]
    assert price > 0
    print(f"BTC price: {price}")

def test_klines(api):
    r = api.get(f"{BASE_URL}/api/klines/BTCUSDT?interval=1h&limit=100")
    assert r.status_code == 200
    data = r.json()
    assert "candles" in data
    assert len(data["candles"]) > 0
    candle = data["candles"][0]
    assert all(k in candle for k in ["time", "open", "high", "low", "close"])
    print(f"Klines count: {len(data['candles'])}")

def test_indicators(api):
    r = api.get(f"{BASE_URL}/api/indicators/BTCUSDT?interval=1h")
    assert r.status_code == 200
    data = r.json()
    assert "rsi" in data
    assert "macd" in data
    assert "ema20" in data
    assert "ema50" in data
    assert "bb_upper" in data
    print(f"RSI: {data.get('rsi')}, MACD: {data.get('macd')}")

def test_ai_signal(api):
    r = api.get(f"{BASE_URL}/api/signal/BTCUSDT?interval=1h", timeout=60)
    assert r.status_code == 200
    data = r.json()
    assert data.get("signal") in ["BUY", "SELL", "HOLD"]
    assert 0 <= data.get("confidence", -1) <= 100
    print(f"AI Signal: {data.get('signal')} confidence={data.get('confidence')}")

# Bot
def test_bot_status(api):
    r = api.get(f"{BASE_URL}/api/bot")
    assert r.status_code == 200
    data = r.json()
    assert "config" in data
    assert "is_running" in data
    assert "symbol" in data["config"]
    print(f"Bot: enabled={data['config']['enabled']}, symbol={data['config']['symbol']}")

def test_bot_config_update(api):
    r = api.post(f"{BASE_URL}/api/bot/config", json={
        "symbol": "ETHUSDT",
        "strategy": "AI_COMBINED",
        "trade_amount_usdt": 50.0
    })
    assert r.status_code == 200
    data = r.json()
    assert data.get("success") is True
    assert data["config"]["symbol"] == "ETHUSDT"
    # Reset
    api.post(f"{BASE_URL}/api/bot/config", json={"symbol": "BTCUSDT"})

# Trades
def test_trades_history(api):
    r = api.get(f"{BASE_URL}/api/trades")
    assert r.status_code == 200
    data = r.json()
    assert "trades" in data
    print(f"Trades count: {len(data['trades'])}")
