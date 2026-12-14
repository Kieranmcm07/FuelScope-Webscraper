import asyncio
import json
import time
from datetime import datetime, timezone

import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from backend.database import Database
from backend.models import Station, Price
from backend.email_alerts import EmailAlerts, EmailSettings, Subscription, BrevoDelivery, DAY
from backend.config import Settings
from backend.main import create_app

class Delivery:
    def __init__(self, result='accepted'):
        self.sent=[]
        self.result=result
    async def send(self,*args):
        self.sent.append(args)
        return self.result

def fixture(tmp_path):
    db=Database(tmp_path/'test.sqlite3')
    config=EmailSettings(True,'mock-key','s'*48,'sender@example.org','https://fuelscope.example',90)
    delivery=Delivery()
    return db,EmailAlerts(db,config,delivery),delivery

def snapshot(db,price=140,observed=None):
    observed=observed or time.time()
    stamp=datetime.fromtimestamp(observed,timezone.utc).isoformat()
    db.snapshot([Station(id='one',name='Test <station>',brand='BP',address='Road',postcode='XX1 1XX',city='Test',latitude=55,longitude=-3,prices=[Price(fuel='E10',price=price,updated_at='2026-01-01T00:00:00+00:00')])],stamp)

def subscribe(alerts,**kwargs):
    alerts.subscribe(Subscription(email='person@example.org',consent=True,fuel='E10',**kwargs),'test-ip')
    with alerts.db.connect() as c:
        return dict(c.execute('SELECT * FROM email_rules ORDER BY created DESC LIMIT 1').fetchone())

def test_verification_consent_expiry_and_deletion(tmp_path):
    db,a,delivery=fixture(tmp_path);snapshot(db,130)
    with pytest.raises(ValidationError): Subscription(email='person@example.org',consent=False,fuel='E10',station_id='one',target=140)
    row=subscribe(a,station_id='one',target=140)
    a.evaluate()
    with db.connect() as c: assert c.execute('SELECT count(*) FROM email_outbox').fetchone()[0]==1
    asyncio.run(a.deliver_one());assert len(delivery.sent)==1 and '#email-verify=' in delivery.sent[0][2]
    assert 'Retailer updated' not in delivery.sent[0][2]
    with pytest.raises(HTTPException): a.action(a.token(row['id'],'verify',time.time()-1),'verify')
    with pytest.raises(HTTPException): a.action(a.token(row['id'],'unsubscribe'),'verify')
    token=a.token(row['id'],'verify',time.time()+60)
    a.action(token,'verify');a.action(token,'verify')  # idempotent, cannot create extra rules
    a.evaluate();a.evaluate()
    asyncio.run(a.deliver_one())
    assert len(delivery.sent)==2 and 'Retailer updated: 01 Jan 2026, 00:00:00 GMT' in delivery.sent[1][2]
    a.action(a.token(row['id'],'unsubscribe'),'unsubscribe')
    with db.connect() as c:
        for table in ['email_rules','email_outbox','email_observations']: assert c.execute('SELECT count(*) FROM '+table).fetchone()[0]==0
        assert c.execute("SELECT count(*) FROM email_rates WHERE key='delivery'").fetchone()[0]==2

def test_drop_events_restart_and_rate_limits(tmp_path):
    db,a,_=fixture(tmp_path);snapshot(db,150)
    row=subscribe(a,station_id='one',drops=True)
    a.action(a.token(row['id'],'verify',time.time()+60),'verify');a.evaluate()
    snapshot(db,149,time.time()+1);a.evaluate()
    resumed=EmailAlerts(db,a.config,Delivery());resumed.evaluate()
    with db.connect() as c: assert c.execute("SELECT count(*) FROM email_outbox WHERE kind='price'").fetchone()[0]==1
    for _ in range(3): a.subscribe(Subscription(email='person@example.org',consent=True,fuel='E10',station_id='one',drops=True),'test-ip')
    with pytest.raises(HTTPException) as error: subscribe(a,station_id='one',drops=True)
    assert error.value.status_code==429

def test_monthly_low_requires_same_area_continuous_recorded_coverage(tmp_path):
    # Match SQLite observations to the precision of serialized collection times.
    db,a,_=fixture(tmp_path);now=int(time.time());snapshot(db,130,now)
    row=subscribe(a,latitude=55,longitude=-3,radius=5,monthly_low=True)
    a.action(a.token(row['id'],'verify',now+60),'verify');a.evaluate()
    with db.connect() as c:
        assert c.execute("SELECT count(*) FROM email_outbox WHERE kind='price'").fetchone()[0]==0
        c.execute('DELETE FROM email_observations')
        records=[(row['id'],now-30*DAY+i*300,140,1) for i in range(30*288)]
        c.executemany('INSERT INTO email_observations VALUES (?,?,?,?)',records)
        c.execute('UPDATE email_rules SET last_observed=NULL')
    a.evaluate()
    with db.connect() as c:
        assert c.execute("SELECT subject FROM email_outbox WHERE kind='price'").fetchone()[0]=='New recorded 30-day area low'
        c.execute("DELETE FROM email_outbox WHERE kind='price'")
        c.execute('DELETE FROM email_observations WHERE observed>? AND observed<?',(now-DAY-1800,now-DAY))
    snapshot(db,129,now+300);a.evaluate()
    with db.connect() as c: assert c.execute("SELECT count(*) FROM email_outbox WHERE kind='price'").fetchone()[0]==0

def test_delivery_budget_uncertain_timeout_and_stale_queue(tmp_path):
    db,a,delivery=fixture(tmp_path);row=subscribe(a,station_id='one',target=140)
    delivery.result='uncertain';asyncio.run(a.deliver_one());asyncio.run(a.deliver_one());assert len(delivery.sent)==1
    with db.connect() as c:
        a.enqueue(c,row['id'],'price','Old price','Not current','x')
        c.execute('UPDATE email_rules SET verified=?',(time.time(),))
        c.execute("UPDATE email_outbox SET created=? WHERE kind='price'",(time.time()-700,))
    asyncio.run(a.deliver_one());assert len(delivery.sent)==1
    with db.connect() as c:
        a.enqueue(c,row['id'],'price','New','Current','y')
        c.executemany("INSERT INTO email_rates VALUES ('delivery',?)",[(time.time(),)]*90)
    asyncio.run(a.deliver_one());assert len(delivery.sent)==1

def test_brevo_provider_is_mocked_escaped_and_does_not_fake_success():
    def handler(request):
        assert request.url==httpx.URL('https://api.brevo.com/v3/smtp/email')
        body=json.loads(request.content);assert body['to'][0]['removeTrackingPixel'] is True;assert body['to'][0]['contactPixelTrackingConsent'] is False;assert '&lt;script&gt;' in body['htmlContent'];assert body['headers']['IdempotencyKey']=='event'
        return httpx.Response(201,json={'messageId':'mock-id'})
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            assert await BrevoDelivery(client,EmailSettings(sender='sender@example.org')).send('test@example.org','Test','<script>','event')=='accepted'
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r:httpx.Response(500))) as client:
            assert await BrevoDelivery(client,EmailSettings()).send('test@example.org','Test','Body','event')=='uncertain'
    asyncio.run(run())

def test_api_opt_in_disabled_and_origin_restriction(tmp_path):
    disabled=Settings(mode='live',sync_enabled=False,data_dir=tmp_path)
    with TestClient(create_app(disabled,email_settings=EmailSettings())) as client:
        assert not client.get('/api/email/capabilities').json()['enabled']
        assert client.post('/api/email/subscribe',json={'email':'p@example.org','consent':True,'fuel':'E10','latitude':55,'longitude':-3,'target':140}).status_code==503
    config=EmailSettings(True,'mock','s'*48,'sender@example.org','https://fuelscope.example')
    settings=Settings(mode='live',sync_enabled=False,data_dir=tmp_path,cors_origins=('https://fuelscope.example',))
    with TestClient(create_app(settings,email_settings=config)) as client:
        assert client.options('/api/email/subscribe',headers={'Origin':config.frontend,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}).status_code==200
        body={'email':'p@example.org','consent':True,'fuel':'E10','latitude':55,'longitude':-3,'target':140}
        assert client.post('/api/email/subscribe',json=body,headers={'Origin':'https://evil.example'}).status_code==403
        assert client.post('/api/email/subscribe',json=body,headers={'Origin':config.frontend}).status_code==202
        assert client.options('/api/status',headers={'Origin':config.frontend,'Access-Control-Request-Method':'POST'}).status_code==400


def test_scheduled_snapshot_uses_same_rule_observation_only_once(tmp_path):
    db, alerts, _ = fixture(tmp_path)
    now = int(time.time())
    snapshot(db, 138, now)
    rule = subscribe(alerts, station_id='one', summary='weekly')
    with db.connect() as conn:
        conn.execute('UPDATE email_rules SET verified=? WHERE id=?', (now-7*DAY, rule['id']))
        conn.execute('INSERT INTO email_observations VALUES (?,?,?,?)', (rule['id'], now-7*DAY, 145, 1))
    alerts.evaluate()
    snapshot(db, 139, now+300)
    alerts.evaluate()
    with db.connect() as conn:
        rows = conn.execute("SELECT body FROM email_outbox WHERE kind='summary'").fetchall()
        assert len(rows) == 1
        assert 'Station price about 7 days earlier: 145' in rows[0][0]
        assert 'station=one&fuel=E10' in rows[0][0]


def test_email_payload_limit_and_private_validation_errors(tmp_path):
    settings=Settings(mode='demo',sync_enabled=False,data_dir=tmp_path)
    with TestClient(create_app(settings,email_settings=EmailSettings())) as client:
        for path in ('verify','unsubscribe','subscribe'):
            invalid=client.post('/api/email/'+path,json={'token':'private-marker','email':'private-marker'})
            assert invalid.status_code==422 and 'private-marker' not in invalid.text
            response=client.post('/api/email/'+path,content=iter([b' '*6000,b' '*3000]),headers={'Content-Type':'application/json'})
            assert response.status_code==413
            assert response.headers['cache-control']=='no-store'
            assert response.headers['x-frame-options']=='DENY'
            assert "frame-ancestors 'none'" in response.headers['content-security-policy']
