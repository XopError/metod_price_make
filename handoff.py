"""Check complete file ownership and export disjoint participant packages."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parent


def check():
    manifest=json.loads((ROOT/'OWNERSHIP.json').read_text(encoding='utf-8'))
    files=manifest['files']
    for name in files:
        path=Path(name)
        if path.is_absolute() or '..' in path.parts or not (ROOT/path).is_file():
            raise ValueError('Invalid or missing product file: '+name)
    actual=set(subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard'],cwd=ROOT,text=True).splitlines())
    if actual!=set(files):
        raise ValueError('Missing owners: '+str(sorted(actual-set(files)))+'; stale entries: '+str(sorted(set(files)-actual)))
    print(f'{len(files)} product files; every file has exactly one owner')
    return manifest


def export(destination):
    manifest=check();destination=Path(destination).resolve();destination.mkdir(parents=True,exist_ok=True)
    for owner in sorted(set(manifest['files'].values())):
        files={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name,value in manifest['files'].items() if value==owner}
        with ZipFile(destination/(owner+'.zip'),'w',ZIP_DEFLATED) as archive:
            for name in files:archive.write(ROOT/name,'product/'+name)
            archive.writestr('MANIFEST.json',json.dumps({'owner':owner,'files':files},ensure_ascii=False,indent=2))
            archive.writestr('HOW_TO.md',f'''# Файлы участника {owner}

Файлы с исходными путями находятся в product/. Список и SHA-256 — в MANIFEST.json.
1. Клонируйте репозиторий и переключитесь на web_prog из своей учётной записи.
2. Проверьте закреплённые файлы и Issues в TASKS.md. Сверьте изменения с текущей веткой перед копированием.
3. Вносите дальнейшие изменения только в свою часть; согласуйте изменения общих контрактов с владельцем.
4. Добавляйте в commit только проверенные файлы своего списка; затем сделайте commit/push самостоятельно.

Код уже опубликован. Совпадающие файлы не создадут нового коммита. Этот архив передаёт ответственность и исходники, а не подменяет автора прошлых коммитов. Не удаляйте чужие файлы и не переписывайте историю ради переатрибуции.
''')
        print(owner,len(files),str(destination/(owner+'.zip')))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--export',metavar='DIRECTORY')
    args=parser.parse_args()
    if args.export:export(args.export)
    else:check()
