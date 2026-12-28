import pytest
from unittest.mock import AsyncMock, MagicMock, patch
import aiohttp
from main.network import NetworkKernel
from main.config import ConfigManager

@pytest.mark.asyncio
async def test_network_kernel_retry_backoff():
    config = ConfigManager()
    kernel = NetworkKernel(config)
    kernel.boot = AsyncMock()  # Prevent boot from overriding session
    
    # Mock session and responses
    mock_session = MagicMock()
    kernel.session = mock_session
    
    # Simulate 2 rate-limited responses (429) then success
    resp_429_1 = MagicMock()
    resp_429_1.status = 429
    resp_429_1.__aenter__ = AsyncMock(return_value=resp_429_1)
    resp_429_1.__aexit__ = AsyncMock(return_value=None)
    
    resp_429_2 = MagicMock()
    resp_429_2.status = 429
    resp_429_2.__aenter__ = AsyncMock(return_value=resp_429_2)
    resp_429_2.__aexit__ = AsyncMock(return_value=None)

    resp_200 = MagicMock()
    resp_200.status = 200
    resp_200.raise_for_status = MagicMock()
    resp_200.json = AsyncMock(return_value={"result": "ok"})
    resp_200.__aenter__ = AsyncMock(return_value=resp_200)
    resp_200.__aexit__ = AsyncMock(return_value=None)
    
    mock_session.get.side_effect = [resp_429_1, resp_429_2, resp_200]
    
    with patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        data = await kernel.fetch("/api/test")
        assert data == {"result": "ok"}
        assert mock_session.get.call_count == 3
        # Should have slept with exponential backoff on 429: 2**2 = 4, 2**3 = 8
        mock_sleep.assert_any_call(4)
        mock_sleep.assert_any_call(8)

@pytest.mark.asyncio
async def test_network_kernel_retry_client_error():
    config = ConfigManager()
    kernel = NetworkKernel(config)
    kernel.boot = AsyncMock()  # Prevent boot from overriding session
    
    mock_session = MagicMock()
    kernel.session = mock_session
    
    # Simulate ClientError on first 2 attempts, then success
    resp_200 = MagicMock()
    resp_200.status = 200
    resp_200.raise_for_status = MagicMock()
    resp_200.json = AsyncMock(return_value={"result": "success"})
    resp_200.__aenter__ = AsyncMock(return_value=resp_200)
    resp_200.__aexit__ = AsyncMock(return_value=None)
    
    mock_session.get.side_effect = [
        aiohttp.ClientError("Connection reset"),
        aiohttp.ClientError("Timeout"),
        resp_200
    ]
    
    with patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        data = await kernel.fetch("/api/test")
        assert data == {"result": "success"}
        assert mock_session.get.call_count == 3
        # Should sleep 1s between failed attempts
        mock_sleep.assert_any_call(1)

@pytest.mark.asyncio
async def test_network_kernel_dynamic_mirror_failover():
    config = ConfigManager()
    config.mirror = "https://api.broken-mirror.com"
    kernel = NetworkKernel(config)
    kernel.boot = AsyncMock()

    mock_session = MagicMock()
    kernel.session = mock_session

    resp_502 = MagicMock()
    resp_502.status = 502
    resp_502.__aenter__ = AsyncMock(return_value=resp_502)
    resp_502.__aexit__ = AsyncMock(return_value=None)

    resp_200 = MagicMock()
    resp_200.status = 200
    resp_200.raise_for_status = MagicMock()
    resp_200.json = AsyncMock(return_value={"status": "recovered"})
    resp_200.__aenter__ = AsyncMock(return_value=resp_200)
    resp_200.__aexit__ = AsyncMock(return_value=None)

    # First mirror fails with 502, second mirror succeeds with 200
    mock_session.get.side_effect = [resp_502, resp_200]

    with patch("asyncio.sleep", new_callable=AsyncMock):
        data = await kernel.fetch("/api/health")
        assert data == {"status": "recovered"}
        # Mirror was dynamically updated to working one
        assert config.mirror != "https://api.broken-mirror.com"


@pytest.mark.asyncio
async def test_network_kernel_does_not_retry_400_bad_request():
    config = ConfigManager()
    kernel = NetworkKernel(config)
    kernel.boot = AsyncMock()

    mock_session = MagicMock()
    kernel.session = mock_session

    resp_400 = MagicMock()
    resp_400.status = 400
    resp_400.text = AsyncMock(return_value='{"error":"order: Invalid value"}')
    resp_400.raise_for_status = MagicMock(
        side_effect=aiohttp.ClientResponseError(
            request_info=MagicMock(),
            history=(),
            status=400,
            message="Bad Request",
        )
    )
    resp_400.__aenter__ = AsyncMock(return_value=resp_400)
    resp_400.__aexit__ = AsyncMock(return_value=None)

    mock_session.get.return_value = resp_400

    with patch("asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        data = await kernel.fetch("/api/works", params={"order": "bad"})
        assert data is None
        assert mock_session.get.call_count == 1
        mock_sleep.assert_not_called()

