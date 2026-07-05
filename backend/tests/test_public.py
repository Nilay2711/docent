import routes.public as pub


# ---------- domain allowlist logic (pure) ----------

def test_host_parses_hostname():
    assert pub._host("https://example.com/page?x=1") == "example.com"
    assert pub._host("not a url") == ""


def test_domain_allowed_when_list_empty():
    # Empty allowlist = allow anywhere.
    assert pub.domain_allowed({"allowed_domains": []}, "https://any.com") is True


def test_domain_allowed_direct_link_no_parent():
    # Allowlist only restricts embedding; a direct link (no referrer) is allowed.
    assert pub.domain_allowed({"allowed_domains": ["a.com"]}, None) is True


def test_domain_allowed_matches():
    assert pub.domain_allowed({"allowed_domains": ["a.com"]}, "https://a.com/x") is True


def test_domain_allowed_blocks_other_site():
    assert pub.domain_allowed({"allowed_domains": ["a.com"]}, "https://evil.com") is False


# ---------- public chat gating ----------

def test_public_chat_rejected_when_not_public(anon_client, monkeypatch):
    monkeypatch.setattr(
        pub, "get_bot_by_public_key",
        lambda k: {"bot_id": "b", "is_public": False, "is_active": True, "user_id": "u"},
    )
    r = anon_client.post("/public/chat/stream", json={"public_key": "k", "query": "hi"})
    assert r.status_code == 403


def test_public_chat_404_when_missing(anon_client, monkeypatch):
    monkeypatch.setattr(pub, "get_bot_by_public_key", lambda k: None)
    r = anon_client.post("/public/chat/stream", json={"public_key": "nope", "query": "hi"})
    assert r.status_code == 404
