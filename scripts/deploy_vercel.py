"""Deploy a folder of static files to Vercel (production) with the Vercel REST API.

  Public website:        python3 scripts/deploy_vercel.py --dir site --name career-hub
  Private interview app: python3 scripts/deploy_vercel.py --dir ../career-tools/interview-app/dist --name career-interview-prep --private

Plain English:
  1. Uploads every file in --dir (Vercel skips files it already has, by checksum).
  2. Creates a production deployment of a project called --name (created on first run).
  3. --private turns on Vercel Authentication for every deployment, so only people logged in to
     your Vercel account can open it. Without --private, protection is switched off (public site).
  4. Prints the live URL.

The token: in a Claude cloud session the network proxy adds it automatically (set up once under the
environment's network secrets for api.vercel.com). On your own computer: export VERCEL_TOKEN=... first.
"""
import argparse, hashlib, json, os, sys, time, urllib.error, urllib.request

API = "https://api.vercel.com"
TOKEN = os.environ.get("VERCEL_TOKEN", "proxy-injected")   # placeholder: the proxy replaces it


def call(method, path, body=None, raw=None, headers=None):
    h = {"Authorization": f"Bearer {TOKEN}"}
    h.update(headers or {})
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    if body is not None:
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(API + path, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            txt = r.read().decode()
            return json.loads(txt) if txt else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        if "missingToken" in msg or e.code in (401, 403):
            sys.exit(f"Vercel refused the request ({e.code}): the access token is missing or wrong.\n{msg}")
        raise SystemExit(f"Vercel API error {e.code} on {path}: {msg}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", required=True); ap.add_argument("--name", required=True)
    ap.add_argument("--private", action="store_true")
    a = ap.parse_args()
    root = os.path.abspath(a.dir)
    files = []
    for dp, _, fns in os.walk(root):
        for fn in fns:
            p = os.path.join(dp, fn)
            b = open(p, "rb").read()
            sha = hashlib.sha1(b).hexdigest()
            rel = os.path.relpath(p, root).replace(os.sep, "/")
            call("POST", "/v2/files", raw=b, headers={"Content-Type": "application/octet-stream",
                 "x-vercel-digest": sha, "Content-Length": str(len(b))})
            files.append({"file": rel, "sha": sha, "size": len(b)})
    print(f"uploaded {len(files)} files")
    dep = call("POST", "/v13/deployments?skipAutoDetectionConfirmation=1", {
        "name": a.name, "target": "production", "files": files,
        "projectSettings": {"framework": None, "buildCommand": None, "installCommand": None, "outputDirectory": None}})
    pid = dep.get("projectId")
    call("PATCH", f"/v9/projects/{pid}", {"ssoProtection": {"deploymentType": "all_except_custom_domains"} if a.private else None})
    for _ in range(60):
        st = call("GET", f"/v13/deployments/{dep['id']}")
        if st.get("readyState") in ("READY", "ERROR", "CANCELED"):
            break
        time.sleep(3)
    print("state:", st.get("readyState"))
    aliases = st.get("alias") or []
    prod = next((x for x in aliases if x.endswith(".vercel.app") and x.count("-") <= a.name.count("-") + 1), aliases[0] if aliases else st.get("url"))
    print(json.dumps({"url": f"https://{prod}", "all_aliases": aliases, "private": a.private}, indent=1))


if __name__ == "__main__":
    main()
