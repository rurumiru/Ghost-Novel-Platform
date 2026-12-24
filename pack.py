from pathlib import Path
import zipfile
with zipfile.ZipFile('er-novels.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in Path('theme').rglob('*'):
        if f.is_file(): z.write(f,f.relative_to('theme').as_posix())

# The independent ZIP needs no /er endpoints or custom Ghost routes.
import json
with zipfile.ZipFile("ghost-novels.zip","w",zipfile.ZIP_DEFLATED) as z:
    for f in Path("theme").rglob("*"):
        if not f.is_file(): continue
        name = f.relative_to("theme").as_posix()
        if name.startswith("assets/ghost/"): continue
        if name == "package.json":
            pkg=json.loads(f.read_text(encoding="utf-8-sig"))
            pkg.update(name="ghost-novels",version="2.0.0",description="Ghost Novels for standard Ghost 6")
            z.writestr(name,json.dumps(pkg,indent=2))
        elif name == "default.hbs":
            z.writestr(name,f.read_text(encoding='utf-8-sig').replace('<script src="{{asset "account.js"}}"','<script src="{{asset "native.js"}}" defer></script>\n<script src="{{asset "account.js"}}"'))
        else: z.write(f,name)
