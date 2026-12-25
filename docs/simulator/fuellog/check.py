import json,urllib.request as u,sys
h={'X-Benzin-Test':'1','Content-Type':'application/json'}
def req(p,m='GET',data=None):
 r=u.urlopen(u.Request('http://127.0.0.1:8792/'+p,headers=h,method=m,data=json.dumps(data).encode() if data else None))
 if r.status!=204:return json.load(r)
h['Authorization']='Bearer '+req('session','POST')['token']
s=req('vehicles')
for action in sys.argv[1:]:
 for car in ['bmw','mercedes','mazda']:
  h['If-Match']=s['revision']
  s=req('vehicles/'+car,'POST',{'action':int(action) if action.isdigit() else action})
print([c['ml'] for c in s['cars']])
req('session','DELETE')
