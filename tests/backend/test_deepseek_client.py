import os
import sys
from types import SimpleNamespace

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "BE"))


@pytest.mark.asyncio
async def test_create_chat_completion_reuses_async_client(monkeypatch):
    from app.services import deepseek_client

    created_clients = []

    class FakeResponse:
        status_code = 200

        def raise_for_status(self):
            return None

        def json(self):
            return {"choices": [{"message": {"content": '{"ok": true}'}}]}

    class FakeAsyncClient:
        def __init__(self, timeout):
            self.timeout = timeout
            self.is_closed = False
            created_clients.append(self)

        async def post(self, *args, **kwargs):
            return FakeResponse()

        async def aclose(self):
            self.is_closed = True

    monkeypatch.setattr(deepseek_client.httpx, "AsyncClient", FakeAsyncClient)
    monkeypatch.setattr(
        deepseek_client,
        "settings",
        SimpleNamespace(
            deepseek_api_key="test-key",
            deepseek_api_base_url="https://api.example.test",
            deepseek_model="deepseek-chat",
            deepseek_max_tokens=80,
            deepseek_temperature=0.2,
            deepseek_timeout_seconds=30,
        ),
    )

    await deepseek_client.close_deepseek_client()
    try:
        for _ in range(3):
            response = await deepseek_client.create_chat_completion(
                system_prompt="Return JSON.",
                user_prompt="Return {\"ok\": true}.",
                timeout_seconds=12,
            )
            assert response["content"] == '{"ok": true}'

        assert len(created_clients) == 1
        assert created_clients[0].timeout == 12
    finally:
        await deepseek_client.close_deepseek_client()


@pytest.mark.parametrize(
    "statuses, retry_after, waits",
    [([429, 200], "5", [5]), ([503, 429, 200], "", [2, 6]), ([429, 429, 429], "900", [20, 20]), ([401], "", [])],
    ids=["asked", "default", "gives up", "not busy"],
)
@pytest.mark.asyncio
async def test_a_busy_api_is_asked_again_after_a_pause(monkeypatch, statuses, retry_after, waits):
    import httpx

    from app.services import deepseek_client

    slept = []
    replies = iter(statuses)

    def answer(request):
        return httpx.Response(
            next(replies), headers={"retry-after": retry_after}, json={"choices": [{"message": {"content": "{}"}}]}
        )

    async def sleep(seconds):
        slept.append(int(seconds))

    async def get_client(timeout):
        return httpx.AsyncClient(transport=httpx.MockTransport(answer))

    monkeypatch.setattr(deepseek_client, "_get_deepseek_client", get_client)
    monkeypatch.setattr(deepseek_client.asyncio, "sleep", sleep)
    monkeypatch.setattr(
        deepseek_client,
        "settings",
        SimpleNamespace(
            deepseek_api_key="test-key",
            deepseek_api_base_url="https://api.example.test",
            deepseek_model="deepseek-chat",
            deepseek_max_tokens=80,
            deepseek_temperature=0.2,
            deepseek_timeout_seconds=30,
        ),
    )

    call = deepseek_client.create_chat_completion(system_prompt="Return JSON.", user_prompt="{}")
    if statuses[-1] == 200:
        assert (await call)["content"] == "{}"
    else:
        with pytest.raises(deepseek_client.DeepSeekAPIError, match=str(statuses[-1])):
            await call
    assert slept == waits
