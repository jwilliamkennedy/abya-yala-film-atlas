"""Promote the beta to the main site (the repository root). Run only when John says so.

usage: python3 tools/promote_beta.py <private archive dir> [--apply | --to <empty folder outside the repository>]
Without --apply it prints the plan and checks the pages. With --to it also writes the new main site into that folder, to be looked
at, and changes nothing here. With --apply:
  1. every file under beta/ is copied to the same path at the root (beta/x -> x); addresses that name the beta on GitHub Pages
     become the public domain's (canonical links, previews, citations, sitemap, the page a correction is about);
     the tag that keeps the beta out of search engines comes off, and nothing is written if a page would still carry one;
  2. root files the new main site does not use (the old layered main site, passes/, old review pages) are copied
     to <archive>/site-repo-main/<path> and then removed from the public repository (git rm). Nothing is deleted
     beyond git: the archive and git history keep them;
  3. kept at the root regardless: README.md, CITATION.cff, .zenodo.json, .nojekyll, .gitignore, go.html, LICENSE, robots.txt, .github/, tools/, beta/.
The beta stays where it is, as the preview for the next round."""
import os, sys, shutil, subprocess, pathlib, re

KEEP = {'.assetsignore', '_redirects', 'README.md', 'CITATION.cff', '.zenodo.json', '.nojekyll', '.gitignore', 'go.html', 'LICENSE', 'robots.txt'}
KEEP_DIRS = ('.github/', 'tools/', 'beta/', 'docs/')
# On the beta only, never copied to the root: the entry area for administrators (owner's word, 20 Dec 2026).
BETA_ONLY = ('beta/entry/',)
TEXT = re.compile(r'\.(html|xml|js|css|json|txt|md|csv)$')

OLD = re.compile(r'jwilliamkennedy\.github\.io(/|%2F)abya-yala-film-atlas(?:\1beta(?![\w-]))?', re.I)
SITE = 'indigenouscinemaatlas.org'
NOINDEX = re.compile(r'<meta\b[^>]*\bnoindex\b', re.I)
# Kept out of search engines on the main site too: a page that only sends its reader on, or says a record is not here, and the earlier map.
STUB = re.compile(r'<meta http-equiv="refresh"|<title>Not on the atlas |<title>Previous flat beta ')

def promoted(f):
    """The text of a beta file as the main site has it."""
    t = pathlib.Path(f).read_text(encoding='utf-8', errors='surrogateescape')
    return OLD.sub(SITE, t).replace('<meta name="robots" content="noindex" data-beta>', '')

def refuse_hidden(beta):
    """Stops, before anything is written, if a page of the new main site would ask search engines to leave it out."""
    hidden = [f[len('beta/'):] for f in beta if f.endswith('.html') and NOINDEX.search(t := promoted(f)) and not STUB.search(t)]
    if hidden:
        sys.exit(f'refused: {len(hidden)} pages would carry noindex on the main site: ' + ', '.join(hidden[:10]))

def git_files():
    return [f for f in subprocess.run(['git', 'ls-files'], capture_output=True, text=True).stdout.split('\n') if f]

def write(beta, root):
    for f in beta:
        dst = root / f[len('beta/'):]
        dst.parent.mkdir(parents=True, exist_ok=True)
        if TEXT.search(f):
            dst.write_text(promoted(f), encoding='utf-8', errors='surrogateescape')
        else:
            shutil.copy2(f, dst)

def main(archive, apply, to=None):
    files = git_files()
    beta = [f for f in files if f.startswith('beta/') and not f.startswith(BETA_ONLY)]
    targets = {f[len('beta/'):] for f in beta}
    old_root = [f for f in files if not f.startswith(KEEP_DIRS) and f not in KEEP and f not in targets]
    replaced = [f for f in files if not f.startswith(KEEP_DIRS) and f in targets]
    print(f'copy beta -> root: {len(beta)} files ({len(replaced)} replace older root versions)')
    print(f'archive and remove from the public repo: {len(old_root)} root files no longer used')
    groups = {}
    for f in old_root:
        groups.setdefault(f.split('/')[0] if '/' in f else '(root files)', []).append(f)
    for g, fs in sorted(groups.items(), key=lambda x: -len(x[1])):
        print(f'   {len(fs):4}  {g}' + ('' if len(fs) > 6 else '  ' + ', '.join(fs)))
    refuse_hidden(beta)
    if to:
        to = pathlib.Path(to).resolve()
        if to.is_relative_to(pathlib.Path.cwd()) or to.exists() and any(to.iterdir()):
            sys.exit('refused: --to needs an empty folder outside the repository')
        write(beta, to)
        print('dry run: the new main site is in', to)
        return
    if not apply:
        return
    arch = pathlib.Path(archive) / 'site-repo-main'
    for f in old_root + replaced:  # keep a copy of every main-site file that changes or leaves
        dst = arch / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, dst)
    if old_root:
        subprocess.run(['git', 'rm', '-q', '--'] + old_root, check=True)
    write(beta, pathlib.Path('.'))
    subprocess.run(['git', 'add', '-A', '--', '.'], check=True)
    print('done: review with git status, then commit')

if __name__ == '__main__':
    main(sys.argv[1], '--apply' in sys.argv, sys.argv[sys.argv.index('--to') + 1] if '--to' in sys.argv else None)
