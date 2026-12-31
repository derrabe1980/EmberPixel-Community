"""Fail releases on suspicious credential patterns, dangerous app APIs, or stale bundle."""
from pathlib import Path
import re, subprocess, sys
root=Path(__file__).resolve().parent.parent
patterns={
 "private key":r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
 "AWS key":r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
 "GitHub token":r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b",
 "Stripe key":r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,}\b",
 "Google API key":r"\bAIza[0-9A-Za-z_-]{35}\b",
 "credential URL":r"(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|https?)://[^\s/:@]+:[^\s/@]+@",
 "credential assignment":r"(?i)\b(?:api[_-]?key|client[_-]?secret|password|access[_-]?token|db[_-]?password)\b\s*[:=]\s*['\x22][^'\x22]{6,}['\x22]"
}
files=[p for p in (root/'src').rglob('*') if p.is_file()]+[root/'index.html']
for p in files:
    s=p.read_text(encoding='utf-8')
    for name,pattern in patterns.items():
        if re.search(pattern,s): raise SystemExit(f"Potential {name} in {p.relative_to(root)}; no value printed")
app=(root/'index.html').read_text(encoding='utf-8')
# Permit exactly one credentials-free GET to the public latest release endpoint.
# Everything else remains prohibited; browser CSP independently limits connect-src.
allowed="fetch('https://api.github.com/repos/derrabe1980/EmberPixel-Community/releases/latest',{method:'GET',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:controller.signal})"
updates=(root/'src/updates.js').read_text(encoding='utf-8')
if app.count(allowed)!=1 or updates.count(allowed)!=1:
    raise SystemExit('Expected exactly one fixed public update request')
version=(root/'VERSION').read_text(encoding='utf-8').strip()
if f"const installedVersion = '{version}';" not in updates:
    raise SystemExit('Update check version does not match VERSION')
if 'connect-src blob: https://api.github.com/repos/derrabe1980/EmberPixel-Community/releases/latest' not in app:
    raise SystemExit('Missing restricted update connection policy')
app=app.replace(allowed,'',1)
for name,p in {'fetch':r'\bfetch\s*\(', 'external request':r'\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b', 'eval':r'\beval\s*\(', 'dynamic code':r'\bnew\s+Function\s*\(', 'cookie':r'document\.cookie', 'service worker':r'\bserviceWorker\b'}.items():
    if re.search(p,app): raise SystemExit(f"Unexpected {name} in standalone app")
subprocess.run([sys.executable,str(root/'tools/build.py'),'--check'],check=True)
print("Application secret-pattern, network API and build checks passed.")
