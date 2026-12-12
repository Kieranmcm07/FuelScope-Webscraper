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
    assert rendered.count('<img') == 1 and 'src="https://fuel.example/assets/apple-touch-icon.png"' in rendered
    assert '<script' not in rendered and '<link' not in rendered
    assert 'role="presentation"' in rendered and '<html lang="en">' in rendered


def test_email_template_does_not_convert_malformed_or_unconfigured_links():
    for base in ['', 'https://fuel.example']:
        rendered = render_email('Fuel update', 'https://fuel.example/#email-verify=a" onclick="bad', base)
        assert '<a ' not in rendered and 'onclick="bad' not in rendered

def test_uk_email_dates_preserve_instants_at_both_daylight_saving_transitions():
    from backend.email_templates import format_email_body
    for raw, expected in [
        ('2026-03-29T00:59:59+00:00','29 Mar 2026, 00:59:59 GMT'),
        ('2026-03-29T01:00:00Z','29 Mar 2026, 02:00:00 BST'),
        ('2026-10-25T00:59:59+00:00','25 Oct 2026, 01:59:59 BST'),
        ('2026-10-25T01:00:00+00:00','25 Oct 2026, 01:00:00 GMT')]:
        body=f'Retailer updated: {raw}\nCollected by FuelScope: {raw}\nhttps://fuel.example/#email-unsubscribe=abc_DEF-123'
        formatted=format_email_body(body)
        assert f'Retailer updated: {expected}' in formatted
        assert f'Collected by FuelScope: {expected}' in formatted
        assert formatted.endswith('#email-unsubscribe=abc_DEF-123')
    assert format_email_body('Retailer updated: invalid') == 'Retailer updated: invalid'
    assert format_email_body('Retailer updated: 2026-01-01T12:00:00') == 'Retailer updated: 2026-01-01T12:00:00'


def test_prominent_email_price_and_plain_text_share_the_exact_original_value():
    from backend.email_templates import format_email_body
    for fuel,label in [('E10','Unleaded (E10)'),('E5','Super unleaded (E5)'),('B7_STANDARD','Diesel (B7)')]:
        plain=format_email_body(f'{fuel}: 139.987 pence per litre.')
        assert plain == f'{label}: 139.987 pence per litre.'
        markup=render_email('Price update',plain,'https://fuel.example')
        assert 'font-size:36px' in markup and '139.987' in markup and label in markup


def test_snapshot_and_station_action_scope():
    from backend.email_templates import station_message, format_email_body
    stations = [dict(id='abc/1', brand='BP', name='Test <Garage>', address='Street', postcode='AB1',
                     price=130+i, latitude=55, longitude=-3, updated_at='2026-04-01T10:30:00Z') for i in range(5)]
    rule = dict(fuel='E10', station_id=None, radius=5, target=131, summary='weekly')
    base = 'https://fuel.example'
    def message():
        return format_email_body(station_message(stations, rule, '2026-04-01T11:00:00Z', 132, base, True, prior_period=135))
    body = message()
    assert 'Area minimum about 7 days earlier: 135p/l.' in body
    assert body.count('Alternative:') == 3 and '5 eligible stations' in body
    assert 'Previous area minimum' in body and '50 litres: £1.00' in body
    assert '1p/l below target' in body and 'Down 2p/l' in body
    markup = render_email('Weekly', body, base)
    assert 'abc%2F1&amp;fuel=E10' in markup and 'Get directions' in markup and '&lt;Garage&gt;' in markup
    stations[0]['price_warning'] = True
    assert 'Unusual reported price' in message() and 'Estimated saving' not in message()
