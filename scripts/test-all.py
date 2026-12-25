"""Run the complete local audit, with an isolated HTTP server and automatic cleanup."""
import os,sys,subprocess,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)))
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
env=os.environ.copy();env["CLEARLAYER_URL"]=f"http://127.0.0.1:{server.server_port}"
def run(args):subprocess.run(args,cwd=root,env=env,check=True)
try:
 print("Unit and metadata tests",flush=True);run(["node","--test",*[str(p.relative_to(root)) for p in sorted((root/"tests").glob("*.test.mjs"))]])
 for filename in ["site_check.py","browser_check.py","video_check.py","v2_check.py","edge_check.py","cancel_check.py","tracking_check.py","crop_check.py","landing_check.py"]:
  print("Running "+filename,flush=True);run([sys.executable,"tests/"+filename])
 print("Complete local audit passed.",flush=True)
finally:
 server.shutdown();server.server_close();thread.join(timeout=2)
