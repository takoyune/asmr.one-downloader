import pytest
import asyncio
import time
from unittest.mock import Mock, patch
from main.orchestrator import Orchestrator

class DummyKernel:
    pass
    
class DummyConfig:
    def __init__(self):
        self.bandwidth_limit_mbps = 10.0
        self.throttle_enabled = False
        self.max_concurrent = 5
        
class DummyDB:
    pass

@pytest.mark.asyncio
async def test_fair_bandwidth_shaping():
    config = DummyConfig()
    orc = Orchestrator(DummyKernel(), config, DummyDB())
    
    # 10 MB/s limit
    limit_bytes_per_sec = 10 * 1024 * 1024
    
    # Test 1 stream
    orc.active_streams = 1
    # For a 1MB chunk, it should sleep 0.1 seconds
    chunk_size = 1024 * 1024
    
    start = time.time()
    await orc._consume_bandwidth(chunk_size)
    elapsed = time.time() - start
    
    assert 0.08 <= elapsed <= 0.15, f"Expected ~0.1s sleep, got {elapsed}"
    
    # Test 4 streams
    orc.active_streams = 4
    # For 4 streams, per stream limit is 2.5 MB/s
    # So a 1MB chunk should take 1 / 2.5 = 0.4 seconds
    start = time.time()
    await orc._consume_bandwidth(chunk_size)
    elapsed = time.time() - start
    
    assert 0.35 <= elapsed <= 0.45, f"Expected ~0.4s sleep, got {elapsed}"
