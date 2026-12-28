"""Current reproducible local suite. Earlier browser scripts are retained as manual fixtures."""
from pathlib import Path
import subprocess,sys
root=Path(__file__).resolve().parents[1]
subprocess.run(['node','--test',*[str(p.relative_to(root)) for p in sorted((root/'tests').glob('*.test.mjs'))]],cwd=root,check=True)
subprocess.run([sys.executable,'tests/site_check.py'],cwd=root,check=True)
print('Current unit and static build checks passed. Run live browser smoke tests separately.')
