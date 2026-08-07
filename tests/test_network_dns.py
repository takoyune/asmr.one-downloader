import sys
import pytest
from unittest.mock import patch, MagicMock
from main.network import NetworkKernel
from main.config import ConfigManager

@pytest.mark.asyncio
async def test_network_kernel_custom_dns_fallback():
    config = ConfigManager()
    config.dns = "1.1.1.1"
    kernel = NetworkKernel(config)
    
    # Simulate aiodns missing by making AsyncResolver raise RuntimeError
    with patch("aiohttp.resolver.AsyncResolver", side_effect=RuntimeError("Resolver requires aiodns library")):
        await kernel.boot()
        assert kernel.session is not None
        assert not kernel.session.closed
        await kernel.shutdown()

@pytest.mark.asyncio
async def test_network_kernel_socks_proxy_fallback():
    config = ConfigManager()
    config.proxy = "socks5://127.0.0.1:1080"
    kernel = NetworkKernel(config)
    
    # Simulate aiohttp_socks missing by setting sys.modules["aiohttp_socks"] = None
    with patch.dict(sys.modules, {"aiohttp_socks": None}):
        await kernel.boot()
        assert kernel.session is not None
        assert not kernel.session.closed
        await kernel.shutdown()
