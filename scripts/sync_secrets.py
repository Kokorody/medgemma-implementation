import subprocess
import os
import sys
import secrets

def get_secret_from_env(key):
    if os.path.exists('secrets/.env'):
        with open('secrets/.env', 'r', encoding='utf-8') as f:
            for line in f:
                if line.strip().startswith(f'{key}='):
                    return line.strip().split('=', 1)[1].strip('"\'')
    return None

gemini_key = get_secret_from_env('GEMINI_API_KEY')
if not gemini_key:
    print('ERROR: GEMINI_API_KEY not found in secrets/.env')
    sys.exit(1)

session_key = secrets.token_hex(32)
modal_key = secrets.token_urlsafe(32)

print('Updating Modal secrets in staging and main environments...')
my_env = os.environ.copy()
my_env['PYTHONIOENCODING'] = 'utf-8'

for env_name in ['staging', 'main']:
    cmd = [
        sys.executable, '-m', 'modal', 'secret', 'create',
        'medgemma-api-key', f'API_KEY={modal_key}',
        '--env', env_name, '--force'
    ]
    res = subprocess.run(cmd, env=my_env, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if res.returncode != 0:
        print(f'Error updating modal secret in {env_name}: {res.stderr}')
        sys.exit(1)
    print(f'Modal secret medgemma-api-key synchronized in {env_name}.')

# Now update GCP Secret Manager
gcp_secrets = {
    'GEMINI_API_KEY': gemini_key,
    'SESSION_SECRET_KEY': session_key,
    'MODAL_API_KEY': modal_key
}

for sname, sval in gcp_secrets.items():
    print(f'Configuring GCP Secret Manager secret: {sname}...')
    chk = subprocess.run(f'gcloud secrets describe {sname} --project=arissa-care', shell=True, capture_output=True)
    if chk.returncode != 0:
        create_res = subprocess.run(f'gcloud secrets create {sname} --replication-policy=automatic --project=arissa-care', shell=True, capture_output=True, text=True)
        if create_res.returncode != 0:
            print(f'Error creating secret {sname}: {create_res.stderr}')
            sys.exit(1)
        print(f'Created secret {sname}')
    
    add_proc = subprocess.Popen(
        f'gcloud secrets versions add {sname} --data-file=- --project=arissa-care',
        shell=True,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE
    )
    out, err = add_proc.communicate(input=sval.encode('utf-8'))
    if add_proc.returncode != 0:
        print(f'Error adding version to {sname}: {err.decode()}')
        sys.exit(1)
    print(f'Successfully added secret version for {sname}')

# Grant Cloud Run service account access
sa = '832731046843-compute@developer.gserviceaccount.com'
print(f'Granting Secret Manager Secret Accessor to {sa}...')
for sname in gcp_secrets.keys():
    subprocess.run(
        f'gcloud secrets add-iam-policy-binding {sname} --member=serviceAccount:{sa} --role=roles/secretmanager.secretAccessor --project=arissa-care --quiet',
        shell=True,
        capture_output=True
    )

print('\n=== ALL SECRETS SYNCHRONIZED ACROSS MODAL & GCP! ===')
