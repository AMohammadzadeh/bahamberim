from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import http.client
class Proxy(BaseHTTPRequestHandler):
 def do_GET(self): self.proxy()
 def do_POST(self): self.proxy()
 def do_OPTIONS(self): self.proxy()
 def log_message(self,*args): pass
 def proxy(self):
  headers=dict(self.headers);headers['X-Forwarded-For']='8.8.8.8'
  body=b''
  if headers.get('Transfer-Encoding','').lower()=='chunked':
   while True:
    size=int(self.rfile.readline().split(b';')[0],16)
    if not size: self.rfile.readline();break
    body+=self.rfile.read(size);self.rfile.read(2)
   headers.pop('Transfer-Encoding',None);headers['Content-Length']=str(len(body))
  else: body=self.rfile.read(int(headers.get('Content-Length',0)))
  c=http.client.HTTPConnection('127.0.0.1',8001,timeout=30);c.request(self.command,self.path,body,headers);r=c.getresponse();data=r.read();self.send_response(r.status)
  for k,v in r.getheaders():
   if k.lower() not in ['transfer-encoding','connection','content-length']: self.send_header(k,v)
  self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);c.close()
ThreadingHTTPServer(('0.0.0.0',8000),Proxy).serve_forever()

