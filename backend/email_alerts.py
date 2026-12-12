"""Opt-in email alerts. Reads published snapshots only; never calls Fuel Finder."""
import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, model_validator
from .models import Fuel
from .worker_lock import WorkerLock
from .email_templates import render_email, format_email_body, station_message
from .housekeeping import housekeeping

log = logging.getLogger('fuelscope.email')
DAY = 86400

@dataclass(frozen=True)
class EmailSettings:
    enabled: bool = False
    key: str = field(default='', repr=False)
    secret: str = field(default='', repr=False)
    sender: str = ''
    frontend: str = ''
    daily_limit: int = 90

    @classmethod
    def from_env(cls):
        enabled = os.getenv('EMAIL_ENABLED', 'false').lower() == 'true'
        if not enabled:
            return cls(secret=os.getenv('EMAIL_TOKEN_SECRET', ''), frontend=os.getenv('PUBLIC_FRONTEND_URL', '').rstrip('/'))
        config = cls(True, os.getenv('BREVO_API_KEY', ''), os.getenv('EMAIL_TOKEN_SECRET', ''),
                     os.getenv('EMAIL_FROM', ''), os.getenv('PUBLIC_FRONTEND_URL', '').rstrip('/'),
                     int(os.getenv('EMAIL_DAILY_LIMIT', '90')))
        origin = urlsplit(config.frontend)
        if not config.key or len(config.secret) < 32 or not re.fullmatch(r'[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+', config.sender):
            raise ValueError('Enabled email requires backend provider key, 32+ character token secret and a verified sender')
        if origin.scheme != 'https' or not origin.hostname or origin.username or origin.password or origin.path or origin.query or origin.fragment:
            raise ValueError('PUBLIC_FRONTEND_URL must be an exact HTTPS origin')
        if not 1 <= config.daily_limit <= 290:
            raise ValueError('EMAIL_DAILY_LIMIT must be between 1 and 290; no paid overage is enabled')
        return config

class Subscription(BaseModel):
    email: str = Field(max_length=254)
    consent: Literal[True]
    fuel: Fuel
    station_id: str | None = Field(None, max_length=200)
    latitude: float | None = Field(None, ge=49, le=61, allow_inf_nan=False)
    longitude: float | None = Field(None, ge=-9, le=3, allow_inf_nan=False)
    radius: float = Field(5, ge=1, le=50, allow_inf_nan=False)
    target: float | None = Field(None, gt=0, lt=1000, allow_inf_nan=False)
    drops: bool = False
    monthly_low: bool = False
    summary: Literal['none', 'weekly', 'monthly'] = 'none'

    @model_validator(mode='after')
    def validate_rule(self):
        self.email = self.email.strip().lower()
        if not re.fullmatch(r'[a-z0-9.!#$%&\x27*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}', self.email):
            raise ValueError('Enter a valid email address')
        if self.station_id:
            if self.monthly_low or self.latitude is not None or self.longitude is not None:
                raise ValueError('Choose a station or a fixed area, not both')
        elif self.latitude is None or self.longitude is None or self.drops:
            raise ValueError('Area rules require a location; price-drop rules require a station')
        if self.target is None and not self.drops and not self.monthly_low and self.summary == 'none':
            raise ValueError('Choose at least one alert preference')
        return self

class TokenBody(BaseModel):
    token: str = Field(min_length=20, max_length=600)

class BrevoDelivery:
    def __init__(self, client, config):
        self.client, self.config = client, config

    async def send(self, email, subject, body, event_id):
        # No SDK, tracking pixels, contacts list, campaigns, or marketing templates.
        response = await self.client.post('https://api.brevo.com/v3/smtp/email',
            headers={'api-key': self.config.key, 'Accept': 'application/json'},
            json={'sender': {'email': self.config.sender, 'name': 'FuelScope'},
                  'to': [{'email': email, 'removeTrackingPixel': True, 'contactPixelTrackingConsent': False}], 'subject': subject, 'textContent': body,
                  'htmlContent': render_email(subject, body, self.config.frontend),
                  'headers': {'IdempotencyKey': event_id}})
        if response.status_code == 429:
            return 'retry'
        if response.status_code != 201:
            # Do not log provider bodies, emails, secrets or tokens.
            return 'rejected' if response.status_code < 500 else 'uncertain'
        return 'accepted' if response.json().get('messageId') else 'uncertain'

class EmailAlerts:
    def __init__(self, db, config, delivery):
        self.db, self.config, self.delivery = db, config, delivery
        with db.connect() as conn:
            conn.executescript('''
                CREATE TABLE IF NOT EXISTS email_rules (
                  id TEXT PRIMARY KEY, email TEXT NOT NULL, rule TEXT NOT NULL,
                  created REAL NOT NULL, verified REAL, consent_version TEXT NOT NULL,
                  last_observed TEXT, last_price REAL, notified_price REAL,
                  UNIQUE(email,rule));
                CREATE TABLE IF NOT EXISTS email_observations (
                  rule_id TEXT NOT NULL, observed REAL NOT NULL, price REAL, count INTEGER NOT NULL,
                  PRIMARY KEY(rule_id,observed));
                CREATE TABLE IF NOT EXISTS email_outbox (
                  id TEXT PRIMARY KEY, rule_id TEXT NOT NULL, kind TEXT NOT NULL,
                  subject TEXT NOT NULL, body TEXT NOT NULL, created REAL NOT NULL,
                  state TEXT NOT NULL DEFAULT 'pending', attempted REAL, next_attempt REAL DEFAULT 0);
                CREATE INDEX IF NOT EXISTS email_queue ON email_outbox(state,next_attempt);
                CREATE TABLE IF NOT EXISTS email_rates (key TEXT NOT NULL, at REAL NOT NULL);
                CREATE INDEX IF NOT EXISTS email_rate_lookup ON email_rates(key,at);
                CREATE INDEX IF NOT EXISTS email_rate_expiry ON email_rates(at);
                CREATE INDEX IF NOT EXISTS email_rule_expiry ON email_rules(created) WHERE verified IS NULL;
                CREATE INDEX IF NOT EXISTS email_outbox_expiry ON email_outbox(created);
                CREATE INDEX IF NOT EXISTS email_outbox_rule ON email_outbox(rule_id);
                CREATE INDEX IF NOT EXISTS email_observation_expiry ON email_observations(observed);
            ''')

    def token(self, rule_id, action, expiry=0):
        payload=f'{rule_id}:{action}:{int(expiry)}'
        signature=hmac.new(self.config.secret.encode(),payload.encode(),hashlib.sha256).hexdigest()
        return base64.urlsafe_b64encode(f'{payload}:{signature}'.encode()).decode().rstrip('=')

    def decode(self, token, action):
        try:
            payload=base64.urlsafe_b64decode(token+'='*(-len(token)%4)).decode()
            rule_id, purpose, expiry, signature=payload.split(':')
            valid=self.token(rule_id,purpose,int(expiry))
            if purpose != action or not hmac.compare_digest(valid,token) or (int(expiry) and int(expiry)<time.time()):
                raise ValueError()
            return rule_id
        except (ValueError, UnicodeError):
            raise HTTPException(400,'This link is invalid or expired. Please request a new subscription.') from None

    def link(self, rule_id, action, expiry=0):
        # Fragments are not sent to frontend servers or in Referer headers.
        return f'{self.config.frontend}/#email-{action}={self.token(rule_id,action,expiry)}'

    def subscribe(self, request, ip):
        now=time.time()
        rule=request.model_dump(exclude={'email','consent'})
        serialized=json.dumps(rule,sort_keys=True,separators=(',',':'))
        with self.db.connect() as conn:
            conn.execute('BEGIN IMMEDIATE')
            for raw,limit,period in [(ip,8,3600),(request.email,4,DAY),('global',100,DAY)]:
                key=hmac.new(self.config.secret.encode(),raw.encode(),hashlib.sha256).hexdigest()
                if conn.execute('SELECT count(*) FROM email_rates WHERE key=? AND at>?',(key,now-period)).fetchone()[0]>=limit:
                    raise HTTPException(429,'Too many requests. Please try again later.')
                conn.execute('INSERT INTO email_rates VALUES (?,?)',(key,now))
            expired=conn.execute('SELECT id FROM email_rules WHERE email=? AND rule=? AND verified IS NULL AND created<?',(request.email,serialized,now-DAY)).fetchone()
            if expired:
                conn.execute('DELETE FROM email_outbox WHERE rule_id=?',(expired[0],))
                conn.execute('DELETE FROM email_rules WHERE id=?',(expired[0],))
            if conn.execute('SELECT count(*) FROM email_rules').fetchone()[0]>=200:
                raise HTTPException(503,'Email alerts are at capacity. Local alerts remain available.')
            if conn.execute('SELECT count(*) FROM email_rules WHERE email=?',(request.email,)).fetchone()[0]>=5:
                return
            if conn.execute('SELECT 1 FROM email_rules WHERE email=? AND rule=?',(request.email,serialized)).fetchone():
                return
            rule_id=secrets.token_hex(16)
            conn.execute('INSERT INTO email_rules(id,email,rule,created,consent_version) VALUES (?,?,?,?,?)',
                         (rule_id,request.email,serialized,now,'2026-12-01'))
            self.enqueue(conn,rule_id,'verify','Verify your FuelScope email alerts','',str(int(now)))

    def action(self, token, action):
        rule_id=self.decode(token,action)
        with self.db.connect() as conn:
            conn.execute('BEGIN IMMEDIATE')
            row=conn.execute('SELECT * FROM email_rules WHERE id=?',(rule_id,)).fetchone()
            if action=='unsubscribe':
                conn.execute('DELETE FROM email_outbox WHERE rule_id=?',(rule_id,))
                conn.execute('DELETE FROM email_observations WHERE rule_id=?',(rule_id,))
                conn.execute('DELETE FROM email_rules WHERE id=?',(rule_id,))
                return 'Subscription removed. Its email address and rule data have been deleted.'
            if not row:
                raise HTTPException(400,'This subscription no longer exists. Please subscribe again.')
            if not row['verified']:
                conn.execute('UPDATE email_rules SET verified=? WHERE id=?',(time.time(),rule_id))
            return 'Email verified. Your selected alerts are now active. Monthly records start accumulating from now.'

    @staticmethod
    def enqueue(conn, rule_id, kind, subject, body, observation):
        event=hashlib.sha256(f'{rule_id}:{kind}:{observation}'.encode()).hexdigest()
        conn.execute('INSERT OR IGNORE INTO email_outbox(id,rule_id,kind,subject,body,created) VALUES (?,?,?,?,?,?)',
                     (event,rule_id,kind,subject,body,time.time()))

    def evaluate(self):
        last=self.db.meta('last_success')
        if not last:
            return
        observed=datetime.fromisoformat(last).timestamp()
        if time.time()-observed>660:
            return  # retain rules; never send old prices as current
        with self.db.connect() as conn:
            rules=[dict(r) for r in conn.execute('SELECT * FROM email_rules WHERE verified IS NOT NULL')]
        for entry in rules:
            if entry['last_observed']==last:
                continue
            rule=json.loads(entry['rule'])
            found=self.db.search(rule['latitude'],rule['longitude'],rule['radius'],rule['fuel'],'price',
                                 ids={rule['station_id']} if rule['station_id'] else None)
            first=found[0] if found else None
            if self.db.meta('last_success') != last:
                return  # Publication raced this read; evaluate the new snapshot next tick.
            price=first['price'] if first else None
            with self.db.connect() as conn:
                conn.execute('BEGIN IMMEDIATE')
                if not conn.execute('SELECT 1 FROM email_rules WHERE id=? AND verified IS NOT NULL',(entry['id'],)).fetchone():
                    continue
                conn.execute('INSERT OR IGNORE INTO email_observations VALUES (?,?,?,?)',(entry['id'],observed,price,len(found)))
                if first:
                    args = (found, rule, last, entry['last_price'], self.config.frontend)
                    reasons=[]
                    if rule['target'] and price<=rule['target'] and (entry['last_price'] is None or entry['last_price']>rule['target'] or price<entry['last_price']) and price!=entry['notified_price']:
                        reasons.append('Target price reached')
                    if rule['drops'] and entry['last_price'] is not None and price<entry['last_price']:
                        reasons.append('Saved station price drop')
                    if rule['monthly_low']:
                        previous=[dict(r) for r in conn.execute('SELECT * FROM email_observations WHERE rule_id=? AND observed>=? AND observed<? ORDER BY observed', (entry['id'],observed-30*DAY-600,observed))]
                        window=[r for r in previous if r['observed']>=observed-30*DAY]
                        coverage=bool(previous and previous[0]['observed']<=observed-30*DAY and window and all(r['count']>0 for r in previous) and max(b-a for a,b in zip([r['observed'] for r in previous],[r['observed'] for r in previous[1:]]+[observed]))<=600)
                        if coverage and price<min(r['price'] for r in window):
                            reasons.append('New recorded 30-day area low')
                    if reasons:
                        subject = ' / '.join(reasons)
                        if first.get('price_warning'):
                            subject = 'Unusual report · check price before travel'
                        self.enqueue(conn,entry['id'],'price',subject,station_message(*args),last)
                        conn.execute('UPDATE email_rules SET notified_price=? WHERE id=?',(price,entry['id']))
                    if rule['summary']!='none':
                        period=(7 if rule['summary']=='weekly' else 30)*DAY
                        bucket=int((observed-entry['verified'])//period)
                        if bucket>=1:
                            # Match only an actual same-rule reading within ten minutes
                            # of one interval earlier. A prior email may not have been sent.
                            start = observed-period
                            previous = conn.execute(
                                'SELECT price FROM email_observations WHERE rule_id=? AND observed BETWEEN ? AND ? '
                                'ORDER BY observed DESC LIMIT 1', (entry['id'],start-600,start)).fetchone()
                            detail = station_message(*args, summary=True, prior_period=previous[0] if previous else None)
                            self.enqueue(conn,entry['id'],'summary',f"Your {rule['summary']} fuel snapshot",detail,str(bucket))
                conn.execute('UPDATE email_rules SET last_observed=?,last_price=? WHERE id=?',(last,price,entry['id']))

    async def deliver_one(self):
        now=time.time()
        with self.db.connect() as conn:
            conn.execute('BEGIN IMMEDIATE')
            # Reserve an attempt before the external call. On crash/timeout it stays
            # uncertain, not blindly replayed, avoiding duplicate messages.
            used=conn.execute("SELECT count(*) FROM email_rates WHERE key='delivery' AND at>=?",(now-DAY,)).fetchone()[0]
            if used>=self.config.daily_limit:
                return
            row=conn.execute("SELECT q.*, r.email,r.created AS subscribed,r.verified FROM email_outbox q JOIN email_rules r ON r.id=q.rule_id WHERE q.state='pending' AND q.next_attempt<=? ORDER BY q.created LIMIT 1",(now,)).fetchone()
            if not row:
                return
            row=dict(row)
            if row['kind']!='verify' and not row['verified']:
                return
            if row['kind']=='verify' and now>row['subscribed']+DAY:
                conn.execute("UPDATE email_outbox SET state='expired' WHERE id=?",(row['id'],));return
            if row['kind']!='verify' and now-row['created']>660:
                conn.execute("UPDATE email_outbox SET state='expired' WHERE id=?",(row['id'],));return
            conn.execute("INSERT INTO email_rates VALUES ('delivery',?)",(now,))
            conn.execute("UPDATE email_outbox SET state='uncertain',attempted=? WHERE id=?",(now,row['id']))
        unsubscribe=self.link(row['rule_id'],'unsubscribe')
        if row['kind']=='verify':
            body='Confirm the email alerts you requested from FuelScope:\n'+self.link(row['rule_id'],'verify',row['subscribed']+DAY)+'\n\nThis link expires in 24 hours. Ignore this message if you did not request it.\n'
        else:
            body=row['body']+'\nSource: UK Government Fuel Finder. Open Government Licence v3.0.\nhttps://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/\nCheck the forecourt price before filling up.\nReport a discrepancy: https://www.fuel-finder.service.gov.uk/motorist/price-report\n'
        body+='\nUnsubscribe and delete this subscription:\n'+unsubscribe+'\n\nFuelScope is independent, free and advertisement-free. No tracking pixels.\n'
        try:
            result=await self.delivery.send(row['email'],row['subject'],format_email_body(body),row['id'])
        except (httpx.HTTPError, ValueError):
            result='uncertain'
        with self.db.connect() as conn:
            conn.execute('UPDATE email_outbox SET state=?,next_attempt=? WHERE id=?',('pending' if result=='retry' else result,now+3600,row['id']))
        log.info('email result=%s',result)

    def cleanup(self):
        housekeeping(self.db.path, email_only=True)

    async def run(self):
        lock=WorkerLock(self.db.path.parent/'email-delivery.lock')
        next_cleanup = 0.0
        try:
            while not lock.acquire():
                await asyncio.sleep(5)
            while True:
                try:
                    if time.monotonic() >= next_cleanup:
                        await asyncio.to_thread(self.cleanup)
                        next_cleanup = time.monotonic() + 3600
                    await asyncio.to_thread(self.evaluate)
                    await self.deliver_one()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    log.warning('Email worker failed; retained rules and queue. No provider details logged.')
                await asyncio.sleep(15)
        finally:
            lock.release()

router=APIRouter(prefix='/api/email')

@router.get('/capabilities')
def capabilities(request: Request):
    enabled=request.app.state.email_config.enabled and request.app.state.fuel_mode=='live'
    return {'enabled':enabled,'provider':'Brevo' if enabled else None,'monthly_history':'New rules require 30 days of area observations with no collection gap over ten minutes.'}

def service(request, require_enabled=True):
    if (require_enabled and not request.app.state.email_config.enabled) or request.app.state.fuel_mode!='live' or len(request.app.state.email_config.secret)<32:
        raise HTTPException(503,'Email delivery is not configured. Local alerts remain available.')
    # No cookie auth. JSON POST and exact Origin check block cross-site form abuse.
    origin=request.headers.get('origin')
    if origin and origin!=request.app.state.email_config.frontend:
        raise HTTPException(403,'Origin not allowed')
    return request.app.state.email_alerts

@router.post('/subscribe',status_code=202)
def subscribe(body: Subscription, request: Request):
    alerts=service(request)
    if body.station_id and not alerts.db.search(None,None,50,body.fuel,'price',ids={body.station_id}):
        raise HTTPException(422,'This station has no eligible price for that fuel.')
    alerts.subscribe(body, request.client.host if request.client else 'unknown')
    return {'message':'If eligible, a verification email has been queued. Your rule only activates after you confirm it. Delivery may be delayed by free sending limits.'}

@router.post('/verify')
def verify(body: TokenBody, request: Request):
    return {'message':service(request).action(body.token,'verify')}

@router.post('/unsubscribe')
def unsubscribe(body: TokenBody, request: Request):
    return {'message':service(request,False).action(body.token,'unsubscribe')}
