"""Assemble the PC and source distributions after running test/assets.mjs."""
import os
import plistlib
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
os.chdir(here)
out = Path('release')
kit = out / 'FabScript-Kit'
assets = sorted(x for x in kit.rglob('*') if x.is_file())
assert len(list(kit.glob('Examples/*.in'))) == 22
assert len(list(kit.glob('SVG/*.svg'))) == 35
for file in kit.glob('SVG/*.svg'):
    root = ET.parse(file).getroot()
    assert root.tag == '{http://www.w3.org/2000/svg}svg'
    assert root.find('.//{http://www.w3.org/2000/svg}stop').get('stop-color')
for file in kit.glob('Examples/*.in'):
    code = file.read_text()
    assert code.startswith('go victoryprocess') and code.endswith('quit\n')
for file in out.glob('mac-*/FabScript.app/Contents/Info.plist'):
    assert plistlib.loads(file.read_bytes())['CFBundleExecutable'] == 'FabScript'
go = Path(subprocess.check_output(['go','env','GOROOT'],text=True).strip())
assert (out/'FabScript.html').read_bytes()==Path('dist/index.html').read_bytes()
with ZipFile(out / 'FabScript-Desktop.zip', 'w', ZIP_DEFLATED) as z:
    z.write('README.md','FabScript/README.md')
    z.write(go/'LICENSE','FabScript/Go-LICENSE.txt')
    for file in assets:
        z.write(file,'FabScript/'+str(file.relative_to(kit)))
    for file in [out/'FabScript.exe',out/'FabScript-Linux-x64',out/'FabScript.html',*sorted(out.glob('mac-*/**/*'))]:
        if file.is_file():
            z.write(file,'FabScript/'+str(file.relative_to(out)))
with ZipFile(out / 'FabScript-Sources.zip', 'w', ZIP_DEFLATED) as z:
    for file in [*(p for p in Path('src').rglob('*') if p.is_file()),*Path('test').glob('*'),*Path('.').glob('*.go'),*map(Path,('go.mod','README.md','package.json','package-lock.json','build.mjs','package.py','build-desktop.sh','.prettierrc','.gitignore'))]:
        z.write(file,'VPStudio/'+str(file))
for file in out.glob('*.zip'):
    with ZipFile(file) as z:
        assert z.testzip() is None
        print(file, len(z.namelist()),'files',file.stat().st_size,'bytes')
