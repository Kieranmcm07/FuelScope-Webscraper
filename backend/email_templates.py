"""Small, accessible email presentation. No remote assets, scripts or tracking pixels."""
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


def render_email(subject: str, body: str, frontend: str) -> str:
    blocks=[]
    for paragraph in body.split('\n\n'):
        lines=[]
        for line in paragraph.splitlines():
            # Only render actions issued for our configured frontend as buttons.
            # All station names, prices and other feed content remain escaped text.
            prefix=frontend+'/#email-'
            if frontend and line.startswith(prefix) and re.fullmatch(r'(verify|unsubscribe)=[A-Za-z0-9_-]+',line[len(prefix):]):
                unsubscribe=line.startswith(prefix+'unsubscribe=')
                label='Unsubscribe & delete this rule' if unsubscribe else 'Confirm my fuel alerts'
                style='color:#3d5e86;text-decoration:underline;font-size:13px' if unsubscribe else 'display:inline-block;background:#245fc1;color:#ffffff;text-decoration:none;border-radius:8px;padding:14px 22px;font-weight:700'
                lines.append(f'<a href="{html.escape(line,quote=True)}" style="{style}">{html.escape(label)}</a>')
            elif re.fullmatch(r'(Unleaded \(E10\)|Super unleaded \(E5\)|Diesel \(B7\)): [0-9]+(?:\.[0-9]+)? pence per litre\.', line):
                label, value = line.split(': ', 1)
                price = value.removesuffix(' pence per litre.')
                lines.append('<span style="display:block;font-size:12px;color:#52677e;margin-top:14px">' + html.escape(label) + '</span><strong style="display:inline-block;font-size:36px;font-weight:700;line-height:1.5;color:#183650">' + html.escape(price) + '</strong><span style="font-size:13px;color:#52677e"> p / litre</span>')
            else:
                lines.append(html.escape(line))
        blocks.append('<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#33475e;overflow-wrap:anywhere">'+'<br>'.join(lines)+'</p>')
    return '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'''+html.escape(subject)+'''</title></head>
<body style="margin:0;background:#edf2f7;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#edf2f7"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;border:1px solid #d6dfeb;border-radius:8px;background:#ffffff;overflow:hidden">
<tr><td style="background:#0f1b2d;padding:26px 28px;border-bottom:3px solid #4685df"><span style="color:#ffffff;font-weight:700;font-size:24px;letter-spacing:-.7px">FuelScope</span><br><span style="color:#b7cae4;font-size:12px;line-height:2">UK fuel price alerts</span></td></tr>
<tr><td style="padding:28px"><p style="margin:0 0 10px;color:#4d6890;font-size:11px;font-weight:700;letter-spacing:1.3px">FUEL PRICE UPDATE</p><h1 style="color:#172b43;font-size:23px;line-height:1.35;margin:0 0 24px">'''+html.escape(subject)+'''</h1>'''+''.join(blocks)+'''</td></tr>
<tr><td style="padding:18px 28px;background:#f5f8fc;border-top:1px solid #e0e7f0;color:#52677e;font-size:12px;line-height:1.6">Free to use. No advertisements or paid placements.<br>Verification and unsubscribe actions only take effect after you confirm.</td></tr></table>
</td></tr></table></body></html>'''
