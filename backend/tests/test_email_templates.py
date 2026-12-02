from backend.email_templates import render_email


def test_email_template_escapes_feed_content_and_only_links_own_signed_actions():
    frontend = 'https://fuel.example'
    body = ('Test <station> & friends\nRetailer updated: original time\n\n'
            'https://fuel.example/#email-verify=abc_123-DEF\n\n'
            'https://fuel.example/#email-unsubscribe=abc_123-DEF\n\n'
            'https://untrusted.example/#email-verify=abc\n<script>alert(1)</script>')
    rendered = render_email('<unsafe subject>', body, frontend)
    assert 'Test &lt;station&gt; &amp; friends' in rendered
    assert '&lt;unsafe subject&gt;' in rendered
    assert '<script>' not in rendered and '&lt;script&gt;' in rendered
    assert rendered.count('<a ') == 2
    assert 'href="https://untrusted.example' not in rendered
    assert 'Confirm my fuel alerts' in rendered
    assert 'Unsubscribe &amp; delete this rule' in rendered
    assert 'Retailer updated: original time' in rendered
    assert '<img' not in rendered and '<script' not in rendered and '<link' not in rendered
    assert 'role="presentation"' in rendered and '<html lang="en">' in rendered


def test_email_template_does_not_convert_malformed_or_unconfigured_links():
    for base in ['', 'https://fuel.example']:
        rendered = render_email('Fuel update', 'https://fuel.example/#email-verify=a" onclick="bad', base)
        assert '<a ' not in rendered and 'onclick="bad' not in rendered
