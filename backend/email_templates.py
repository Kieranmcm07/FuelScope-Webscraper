"""Small, accessible email presentation. One static brand image, no scripts or tracking pixels."""
from urllib.parse import quote
import html
import re
from datetime import datetime
from zoneinfo import ZoneInfo


FUEL_LABELS = {'E10': 'Unleaded (E10)', 'E5': 'Super unleaded (E5)', 'B7_STANDARD': 'Diesel (B7)'}


def format_email_body(body: str) -> str:
    """Presentation only: signed links, prices and the represented instants stay intact."""
    def timestamp(match):
        try:
            value = datetime.fromisoformat(match[2].replace('Z', '+00:00'))
            if value.tzinfo is None:
                return match[0]  # Never guess the timezone of an ambiguous source value.
            local = value.astimezone(ZoneInfo('Europe/London'))
            return match[1] + local.strftime('%d %b %Y, %H:%M:%S %Z')
        except ValueError:
            return match[0]
    body = re.sub(r'(?m)^(Retailer updated: |Collected by FuelScope: )([^\n]+)$', timestamp, body)
    return re.sub(r'(?m)^(E10|E5|B7_STANDARD):', lambda m: FUEL_LABELS[m[1]] + ':', body)


def station_message(found, rule, collected, previous, frontend, summary=False, prior_period=None):
    """One plain-text source for the HTML and plain alternatives."""
    first = found[0]
    price = first['price']
    def clean(value):
        return ' '.join(value.split())
    def name(s):
        return clean(' · '.join(dict.fromkeys(v for v in [s['brand'], s['name']] if v)))
    lines = ['Your station' if rule['station_id'] else 'Lowest reported at collection',
             'Station: ' + name(first), 'Address: ' + clean(first['address'] + ' ' + first['postcode']),
             f"{rule['fuel']}: {price} pence per litre."]
    if first.get('price_warning'):
        lines.append('Unusual reported price. It may be inaccurate. Confirm at the forecourt.')
    if previous is not None:
        label = 'Previous station price' if rule['station_id'] else 'Previous area minimum'
        lines.append(f'{label}: {previous}p/l at the previous check.')
        if previous > price:
            lines.append(f'Down {round(previous-price, 3)}p/l since that check.')
    target = rule.get('target')
    if target:
        difference = round(abs(price-target), 3)
        comparison = 'at target' if target == price else f"{difference}p/l {'below' if price < target else 'above'} target"
        lines.append(f'Target: {target}p/l · {comparison}')
    lines.extend([f"Retailer updated: {first['updated_at']}", f"Collected by FuelScope: {collected}"])
    if summary:
        lines.extend(['', 'At this collection only. This is not a weekly or monthly low.'])
        if prior_period is not None:
            days = 7 if rule['summary'] == 'weekly' else 30
            basis = 'Station price' if rule['station_id'] else 'Area minimum'
            lines.append(f'{basis} about {days} days earlier: {prior_period}p/l.')
    if not rule['station_id']:
        lines.append(f"{len(found)} eligible stations within {rule['radius']} miles (straight-line).")
        if summary and len(found) > 1:
            avg = sum(s['price'] for s in found)/len(found)
            lines.append(f'Local average: {avg:.2f}p/l including all reports.')
            if not any(s.get('price_warning') for s in found):
                lines.append(f'Estimated saving vs average on 50 litres: £{(avg-price)*.5:.2f} before travel.')
            lines.extend(['', 'Other reported prices'])
            for station in found[1:4]:
                warning = ' · Unusual, check at forecourt' if station.get('price_warning') else ''
                lines.extend([f"Alternative: {name(station)} · {clean(station['postcode'])}",
                              f"{station['price']}p/l (+{round(station['price']-price, 3)}p/l){warning}",
                              f"Retailer updated: {station['updated_at']}"])
    lines.extend(['', f"{frontend}/?station={quote(first['id'], safe='')}&fuel={rule['fuel']}",
                  f"https://www.google.com/maps/dir/?api=1&destination={first['latitude']},{first['longitude']}&travelmode=driving"])
    return '\n'.join(lines)+'\n'


def render_email(subject: str, body: str, frontend: str) -> str:
    logo = f'<img src="{html.escape(frontend)}/assets/apple-touch-icon.png" width="44" height="44" alt="FuelScope pump and pin" style="vertical-align:middle;border-radius:11px"> &nbsp;' if frontend else ''
    blocks=[]
    for paragraph in body.split('\n\n'):
        lines=[]
        for line in paragraph.splitlines():
            label = None
            if frontend and re.fullmatch(re.escape(frontend)+r'/#email-(verify|unsubscribe)=[A-Za-z0-9_-]+',line):
                label = 'Unsubscribe & delete this rule' if '/#email-unsubscribe=' in line else 'Confirm my fuel alerts'
            elif frontend and re.fullmatch(re.escape(frontend)+r'/\?station=[\w%~.-]+&fuel=(E10|E5|B7_STANDARD)',line):
                label = 'Open in FuelScope'
            elif re.fullmatch(r'https://www\.google\.com/maps/dir/\?api=1&destination=[\d.-]+,[\d.-]+&travelmode=driving',line):
                label = 'Get directions'
            elif line == 'Report a discrepancy: https://www.fuel-finder.service.gov.uk/motorist/price-report':
                label, line = line.split(': ',1)
            elif line == 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/':
                label = 'Open Government Licence v3.0'
            if label:
                style = 'color:#245388;text-decoration:underline;font-size:13px'
                if label.startswith(('Open in', 'Confirm', 'Get')):
                    colour = '#123455' if label.startswith('Get') else '#165bc1'
                    style = f'display:inline-block;background:{colour};color:white;text-decoration:none;border-radius:10px;padding:12px 18px;margin:4px 0;font-weight:700'
                lines.append(f'<a href="{html.escape(line,quote=True)}" style="{style}">{html.escape(label)}</a>')
            elif line.startswith(('Station: ', 'Alternative: ')):
                lines.append('<strong style="font-size:17px;color:#102f52">'+html.escape(line.split(': ',1)[1])+'</strong>')
            elif line.startswith('Unusual reported'):
                lines.append('<strong style="color:#963c07">'+html.escape(line)+'</strong>')
            elif re.fullmatch(r'(Unleaded \(E10\)|Super unleaded \(E5\)|Diesel \(B7\)): [0-9]+(?:\.[0-9]+)? pence per litre\.', line):
                label, value = line.split(': ', 1)
                price = value.removesuffix(' pence per litre.')
                lines.append('<span style="display:block;font-size:12px;color:#52677e;margin-top:14px">' + html.escape(label) + '</span><strong style="display:inline-block;font-size:36px;font-weight:700;line-height:1.5;color:#183650">' + html.escape(price) + '</strong><span style="font-size:13px;color:#52677e"> p / litre</span>')
            else:
                lines.append(html.escape(line))
        blocks.append('<p style="margin:0 0 14px;padding:16px;background:#f2f7fd;border-radius:12px;font-size:15px;line-height:1.55;color:#33475e;overflow-wrap:anywhere">'+'<br>'.join(lines)+'</p>')
    return '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'''+html.escape(subject)+'''</title></head>
<body style="margin:0;background:#edf2f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#edf2f7"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;border:1px solid #d6dfeb;border-radius:8px;background:#ffffff;overflow:hidden">
<tr><td style="background:#091c36;padding:20px;border-bottom:3px solid #48bdde">'''+logo+'''<span style="color:#ffffff;font-weight:700;font-size:24px;letter-spacing:-.7px">FuelScope</span><br><span style="color:#b7cae4;font-size:12px;line-height:2">UK fuel price alerts</span></td></tr>
<tr><td style="padding:18px"><p style="margin:0 0 10px;color:#4d6890;font-size:11px;font-weight:700;letter-spacing:1.3px">UK FUEL ALERTS</p><h1 style="color:#172b43;font-size:23px;line-height:1.35;margin:0 0 24px">'''+html.escape(subject)+'''</h1>'''+''.join(blocks)+'''</td></tr>
<tr><td style="padding:18px 28px;background:#f5f8fc;border-top:1px solid #e0e7f0;color:#52677e;font-size:12px;line-height:1.6">Independent UK fuel comparison.<br>Verification and unsubscribe actions only take effect after you confirm.</td></tr></table>
</td></tr></table></body></html>'''
