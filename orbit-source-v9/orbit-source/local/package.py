from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path(__file__).resolve().parent
dist=root.parent/'dist'
with ZipFile(dist/'orbit-local.zip','w',ZIP_DEFLATED) as bundle:
    bundle.write(root/'orbit.py','orbit.py')
    bundle.writestr('Windows.cmd','@echo off\r\ncd /d "%~dp0"\r\npy -3 orbit.py\r\npause\r\n')
    bundle.writestr('README.txt','Windows: Install Python 3.9+ and open Windows.cmd or run python orbit.py.\nLinux: Run python3 orbit.py in this folder.\nThe local workbench opens in your browser. Programs run with your OS account permissions. Run trusted projects only.\n')
    for p in sorted(dist.rglob('*')):
        if p.is_file() and p.suffix!='.zip':
            path='web/'+p.relative_to(dist).as_posix()
            if p.name=='index.html':
                bundle.writestr(path,p.read_text().replace('<head>','<head><meta name="orbit-native" content="1">'))
            else:
                bundle.write(p,path)
